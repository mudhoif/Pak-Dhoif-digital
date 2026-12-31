/* inti.js — alat bantu, templat aman, API, cache data, sesi, router, komponen. Tidak ada pustaka luar. */
'use strict';
const VERSI = '1.9.0', CFG = window.KONFIG || {}, DEMO = !CFG.GAS_URL, NAMA = 'Pak Dhoif Digital';

/* ================= TEMPLAT: semua nilai otomatis di-escape ================= */
class Html { constructor(s) { this.s = s; } toString() { return this.s; } }
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nilaiHtml = v => v === null || v === undefined || v === false || v === true ? '' : v instanceof Html ? v.s : Array.isArray(v) ? v.map(nilaiHtml).join('') : esc(v);
function H(t, ...v) { let o = t[0]; for (let i = 0; i < v.length; i++) o += nilaiHtml(v[i]) + t[i + 1]; return new Html(o); }
const mentah = s => new Html(s);
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const ikon = (n, k) => (DEMO && n && !(window.IKON || {})[n] && console.error('ikon tidak ada: ' + n), mentah('<svg class="ik ' + (k || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + ((window.IKON || {})[n] || '') + '</svg>'));

/* ================= FORMAT (waktu WIB) ================= */
const rupiah = n => 'Rp\u00a0' + Math.round(Number(n) || 0).toLocaleString('id-ID');
const rupiahRingkas = n => n >= 1e9 ? 'Rp\u00a0' + (n / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + '\u00a0M' : n >= 1e6 ? 'Rp\u00a0' + (n / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + '\u00a0jt' : n >= 1e3 ? 'Rp\u00a0' + Math.round(n / 1e3).toLocaleString('id-ID') + '\u00a0rb' : 'Rp\u00a0' + n;
const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'], BL3 = BLN.map(b => b.slice(0, 3));
const wib = (ms) => new Date((ms || Date.now()) + 252e5).toISOString().slice(0, 16).replace('T', ' '), hariIni = () => wib().slice(0, 10);
const tgl = s => s ? +s.slice(8, 10) + '\u00a0' + BL3[+s.slice(5, 7) - 1] + '\u00a0' + s.slice(0, 4) : '', tglLengkap = s => s ? +s.slice(8, 10) + ' ' + BLN[+s.slice(5, 7) - 1] + ' ' + s.slice(0, 4) : '';
const tglJam = s => s ? tgl(s) + (s.length > 10 ? ', ' + s.slice(11, 16) : '') : '', namaBulan = p => BLN[+p.slice(5, 7) - 1] + ' ' + p.slice(0, 4);
const geserBulan = (p, n) => { const t = +p.slice(0, 4) * 12 + (+p.slice(5, 7)) - 1 + n; return Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0'); };
const inisial = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase();
const amanUrl = u => /^https?:\/\//i.test(u || '') ? u : '#';
const waUrl = (no, teks) => { const n = String(no || '').replace(/\D/g, '').replace(/^0/, '62'); return n ? 'https://wa.me/' + n + (teks ? '?text=' + encodeURIComponent(teks) : '') : ''; };
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const jeda = ms => new Promise(ok => setTimeout(ok, ms));
const simpanan = { ambil(k, w) { try { return JSON.parse((w || localStorage).getItem(k)); } catch (e) { return null; } }, taruh(k, v, w) { try { (w || localStorage).setItem(k, JSON.stringify(v)); } catch (e) { } }, buang(k, w) { try { (w || localStorage).removeItem(k); } catch (e) { } } };

/* ================= API ================= */
class ApiError extends Error { constructor(code, message, fields) { super(message || 'Terjadi kesalahan.'); this.code = code || 'SERVER'; this.fields = fields || null; } }
const TULIS = /^(auth\.(?!boot)|publik\.(pesan|langganan)|toko\.(pesan$|batal|tukarKode)|bayar\.(kirimBukti|verifikasi|tunai)|tagihan\.(terbit|batal|ubah|ingatkan)|belajar\.progres|kuis\.(mulai|kirim|nilaiEsai)|absen\.masuk|admin\.(ingatkan|simpan|tambah|akses|sertifikat|tandai|verifikasi|hapusPin)|data\.(simpan|hapus|urut)|berkas\.|lms\.tandai|atur\.simpan|notif\.(kuras|tes|massal|hentikan|ulang)|crm\.(sinkron|simpan|hapus|catat|gabung|cekWa)|migrasi\.jalankan|sistem\.(contoh|segarkan)|ai\.(simpan|kunci|hapus|uji)|cs\.(tanya|tandai|hapus)|landing\.(simpan|salin)|testimoni\.(kirim|hapus|periksa)|asesmen\.(mulai|simpan|kirim|nilai|ulang)|karya\.(kirim|nilai)|blog\.(simpan|hapus)|identitas\.simpan|klien\.(simpan|hapus)|proyek\.(simpan|pindah|catat|status|hapus|tugas|setuju)|invoice\.buat|revisi\.(ajukan|tanggapi)|rilis\.(unggah|ubah|hapus)|serah\.|tiket\.(buat|balas|atur|nilai))/;
const API = {
  token: '', tukar: null, jalan: 0, ms: 0, putus: false,
  async panggil(action, payload, o) {
    o = o || {}; const p = Object.assign({}, payload); if (o.sesudah && o.sesudah.length) p._sesudah = o.sesudah;
    if (Kunci.on && !BEBAS_KUNCI.test(action)) await Kunci.sampaiBuka();                       // layar terkunci: permintaan menunggu PIN, bukan gagal
    if (!o.diam) this.bilah(1);
    try {
      const tk = this.token, res = await this.kirim({ action, token: tk || undefined, payload: p }, 0);
      if (res.tokenBaru && tk === this.token) Sesi.perbaruiToken(res.tokenBaru);
      if (res.ms != null) this.ms = res.ms; if (res.nq > 0) kuras();
      if (!res.ok) { const e = res.error || {}; if (e.code === 'AUTH_REQUIRED' && this.token) { if (action !== 'auth.gantiSandi' && !o.lagi && await this.tokenGanti(tk)) return this.panggil(action, payload, Object.assign({}, o, { lagi: 1 })); Sesi.berakhir(); } if (e.code === 'MENUNGGU' && !belumMember(Sesi.me)) segarkanBoot(true); if (e.code === 'PIN' && Sesi.me && !o.pin) { if (await Kunci.minta()) return this.panggil(action, payload, Object.assign({}, o, { pin: 1 })); throw new ApiError('PIN', 'Dibatalkan. Tindakan ini perlu PIN.'); } throw new ApiError(e.code, e.message, e.fields); }
      if (TULIS.test(action) && action !== 'notif.kuras' && action !== 'cs.tanya') Data.setelahTulis(o.dampak, o.sesudah, res.sesudah, res.basi, res.ubah);
      return o.lengkap ? res : res.data;
    } finally { if (!o.diam) this.bilah(-1); }
  },
  /* true bila token sudah diperbarui (misalnya baru ganti sandi) sejak permintaan ini dikirim: ulangi, jangan keluarkan pengguna */
  async tokenGanti(tk) { if (this.tukar) await this.tukar.catch(() => { }); return !!this.token && this.token !== tk; },
  async kirim(req, coba) {
    const ulang = !TULIS.test(req.action);
    try {
      let res;
      if (DEMO) { await muatNaskah('js/demo-server.js'); await jeda(0); res = window.DEMO_SERVER.post(req); }
      else {
        const c = new AbortController(), t = setTimeout(() => c.abort(), /^(berkas\.unggah|bayar\.kirimBukti|karya\.kirim|identitas\.(simpan|paket)|rilis\.(unggah|unduh)|revisi\.ajukan|tiket\.(buat|balas))$/.test(req.action) ? 120000 : 45000);
        try { const r = await fetch(CFG.GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(req), redirect: 'follow', signal: c.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); res = JSON.parse(await r.text()); } finally { clearTimeout(t); }
      }
      this.putus = false;
      if (!res.ok && res.error && res.error.code === 'SERVER_BUSY' && coba < 2) { await jeda(700 * (coba + 1)); return this.kirim(req, coba + 1); }     // aman diulang: belum ada yang tertulis
      return res;
    } catch (e) {
      if (DEMO) throw e;
      if (ulang && coba < 2) { await jeda(600 * (coba + 1)); return this.kirim(req, coba + 1); }
      this.putus = true;                                                                                 // aksi TULIS tidak pernah diulang diam-diam
      if (e.name !== 'AbortError' && await this.hidup()) throw new ApiError('JARINGAN', 'Server belum siap menjawab. Ini bukan masalah internet Anda. ' + (!Sesi.me || Sesi.me.role === 'admin' ? 'Bila Anda admin: di Apps Script, pastikan semua berkas backend sudah ditempel dan disimpan, lalu Deploy versi baru.' : 'Coba beberapa saat lagi.'));
      throw new ApiError('JARINGAN', e.name === 'AbortError' ? 'Server tidak merespons. Periksa hasilnya dulu sebelum mencoba lagi.' : 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.');
    }
  },
  /* server terjangkau tetapi balasannya tidak bisa dibaca = Apps Script sedang galat (biasanya ada berkas yang belum ditempel), bukan internet yang putus */
  async hidup() { if (navigator.onLine === false) return false; const c = new AbortController(), t = setTimeout(() => c.abort(), 8000); try { await fetch(CFG.GAS_URL + '?w=cek', { mode: 'no-cors', signal: c.signal }); return true; } catch (e) { return false; } finally { clearTimeout(t); } },
  bilah(n) { this.jalan = Math.max(0, this.jalan + n); clearTimeout(this.tb); const b = $('#bilah'); if (!b) return; if (this.jalan) this.tb = setTimeout(() => b.classList.add('on'), 120); else b.classList.remove('on'); },
  hangatkan() { if (DEMO) return; const t = simpanan.ambil('kk_hangat', sessionStorage) || 0; if (Date.now() - t < 24e4) return; simpanan.taruh('kk_hangat', Date.now(), sessionStorage); fetch(CFG.GAS_URL + '?w=web', { mode: 'no-cors' }).catch(() => { }); }
};
const kuras = debounce(() => API.panggil('notif.kuras', {}, { diam: true }).catch(() => { }), 600);

/* ================= DATA: tampilkan dulu, segarkan di latar ================= */
/* kemajuan belajar murid ikut disimpan di perangkatnya supaya aplikasi langsung tampil saat dibuka lagi. Pesanan, tagihan, dan materi tidak. Dihapus saat keluar. */
const AWET = /^(auth\.boot|murid\.(beranda|kelas|rapor))\|/;
const sidik = d => { const s = JSON.stringify(d) || ''; let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return h + '.' + s.length; };
const Data = {
  c: {}, jalan: {}, dipakai: new Set(), antre: null, SEGAR: 30000,
  k: (a, p) => a + '|' + JSON.stringify(p || {}),
  intip(a, p) { const e = this.c[this.k(a, p)]; return e && !e.tulis ? e.d : undefined; },
  ambil(a, p, o) {
    o = o || {}; const k = this.k(a, p), e = this.c[k]; if (!o.latar) this.dipakai.add(k);
    if (e && !e.tulis && !o.paksa) { if (e.basi || Date.now() - e.t > (o.ttl == null ? this.SEGAR : o.ttl)) this.jaringan(a, p, k, true); return Promise.resolve(e.d); }
    return this.jaringan(a, o.paksa ? Object.assign({ _fresh: true }, p) : p, k, !!o.latar);
  },
  /* satu permintaan per data: yang sama menumpang. "sah" menjadi salah bila ada penyimpanan yang mengubah data itu selagi permintaan berjalan. */
  jaringan(a, p, k, latar) {
    if (this.jalan[k]) return latar ? this.jalan[k].pr : this.jalan[k].pr.then(d => d === null && this.c[k] === undefined ? this.jaringan(a, p, k, false) : d);
    const j = { sah: true }, buang = () => { if (this.jalan[k] === j) delete this.jalan[k]; }; this.jalan[k] = j;
    return j.pr = this.masukAntre(a, p || {}, latar).then(d => {
      buang(); if (!j.sah) return latar ? null : this.jaringan(a, p, k, false);
      const l = this.c[k], h = sidik(d); this.c[k] = { d, t: Date.now(), h }; this.simpan();
      if ((a === 'publik.beranda' || a === 'publik.landing') && (!l || l.h !== h)) setTimeout(() => { const r = Router.urai(location.hash); if (r.tata === 'p') { Kerangka.pasang(r); gambarKaki(); } }, 0);
      if (latar && l && l.h !== h && this.dipakai.has(k)) Router.segarkanDiam();
      return d;
    }, e => { buang(); if (latar) return null; throw e; });
  },
  masukAntre(a, p, diam) {
    const w = window.KK_AWAL; if (w && w.a === a && !Object.keys(p).length) { window.KK_AWAL = null; return w.j.then(r => { if (!r || !r.ok) throw 0; return r.data; }).catch(() => this.masukAntre(a, p, diam)); }      // sudah diminta js/awal.js sejak halaman mulai dibuka
    return new Promise((ok, gagal) => { if (!this.antre) { this.antre = []; setTimeout(() => this.kirimAntre(), 0); } this.antre.push({ a, p, ok, gagal, diam }); });
  },
  kirimAntre() {
    const q = this.antre, depan = q.filter(j => !j.diam), latar = q.filter(j => j.diam); this.antre = null;
    while (depan.length || latar.length) {                                             // yang ditunggu pengguna berangkat lebih dulu; persiapan menu dipecah kecil supaya yang teratas cepat tiba
      const b = depan.length ? depan.splice(0, 10) : latar.splice(0, 4), diam = b[0].diam, tk = API.token;
      if (b.length === 1) { API.panggil(b[0].a, b[0].p, { diam }).then(b[0].ok, b[0].gagal); continue; }
      API.panggil('batch', { calls: b.map(j => ({ action: j.a, payload: j.p })) }, { diam }).then(r => b.forEach((j, i) => {
        const x = r[i] || {}, e = x.error || {}; if (x.tokenBaru && tk === API.token) { Sesi.perbaruiToken(x.tokenBaru); }
        if (x.ok) return j.ok(x.data); const salah = () => j.gagal(new ApiError(e.code, e.message, e.fields)); if (e.code !== 'AUTH_REQUIRED' || !API.token) return salah();
        API.tokenGanti(tk).then(ya => { if (ya) return API.panggil(j.a, j.p, { diam, lagi: 1 }).then(j.ok, j.gagal); Sesi.berakhir(); salah(); });
      }), e => b.forEach(j => j.gagal(e)));
    }
  },
  /* setelah menyimpan: data yang ikut berubah ditandai "wajib ambil baru", menu lain tetap instan. Server menyebutkan daftarnya (basi, ubah);
     server versi lama tidak, jadi semuanya ditandai. "dampak" membatasi untuk simpanan kecil. Hasil ikutan langsung mengisi cache. */
  setelahTulis(dampak, minta, hasil, basi, ubah) {
    const semua = !basi || basi[0] === '*', kena = k => { if (dampak) return dampak.test(k); if (semua) return true; const a = k.slice(0, k.indexOf('|')); return a === 'data.daftar' ? (ubah || []).includes(JSON.parse(k.slice(a.length + 1)).tabel) : basi.includes(a); };
    Object.keys(this.jalan).forEach(k => { if (k.indexOf('publik.') !== 0 && kena(k)) this.gugur(k); });
    Object.keys(this.c).forEach(k => { if (kena(k)) this.c[k][dampak || k.indexOf('publik.') === 0 ? 'basi' : 'tulis'] = true; });
    (hasil || []).forEach((r, i) => { if (r && r.ok) this.isi(minta[i][0], minta[i][1], r.data); });
    if (!dampak) setTimeout(() => Router.siapkanMenu(), 900);                          // menu lain disiapkan lagi supaya tetap instan
  },
  gugur(k) { const j = this.jalan[k]; if (j) { j.sah = false; delete this.jalan[k]; } },
  isi(a, p, d) { this.c[this.k(a, p)] = { d, t: Date.now(), h: sidik(d) }; this.simpan(); },
  siapkan(daftar) { (daftar || []).forEach(x => { const k = this.k(x[0], x[1]), e = this.c[k]; if ((!e || e.tulis) && !this.jalan[k]) this.jaringan(x[0], x[1], k, true); }); },
  simpanKini() {
    const u = Object.keys(Data.c).filter(k => !Data.c[k].tulis).sort((a, b) => Data.c[b].t - Data.c[a].t), pub = {}, prv = {};
    u.filter(k => k.indexOf('publik.') === 0).slice(0, 12).forEach(k => pub[k] = Data.c[k]); u.filter(k => k.indexOf('publik.') !== 0 && k.indexOf('identitas.daftar') !== 0).slice(0, 30).forEach(k => prv[k] = Data.c[k]);
    simpanan.taruh('kk_pub', pub); if (Kunci.on) return; if (Sesi.me) simpanan.taruh('kk_' + Sesi.me.id, prv, sessionStorage);      // data pribadi hanya di sessionStorage
    if (Sesi.me && Sesi.me.pin) simpanan.buang('kk_awet'); else if (Sesi.me && Sesi.me.role === 'murid') { const a = {}; Object.keys(prv).filter(k => AWET.test(k)).forEach(k => a[k] = prv[k]); simpanan.taruh('kk_awet', { id: Sesi.me.id, d: a }); }
  },
  simpan: debounce(() => Data.simpanKini(), 900),
  pulihkan() { const w = Sesi.me && simpanan.ambil('kk_awet'); [simpanan.ambil('kk_pub'), w && w.id === Sesi.me.id && w.d, Sesi.me && simpanan.ambil('kk_' + Sesi.me.id, sessionStorage)].forEach(o => o && Object.keys(o).forEach(k => { this.c[k] = Object.assign(o[k], { basi: true }); })); },
  kosongkan() { Object.keys(this.c).concat(Object.keys(this.jalan)).forEach(k => { if (k.indexOf('publik.') !== 0) { delete this.c[k]; this.gugur(k); } }); simpanan.buang('kk_awet'); if (Sesi.me) simpanan.buang('kk_' + Sesi.me.id, sessionStorage); }
};

/* ================= SESI ================= */
/* sudah mendaftar tetapi belum disetujui admin: hanya bisa membuka halaman publik dan Status Pendaftaran */
/* tiga jenis pengguna: murid = Murid/Member, guru = Guru/Admin, admin = Super Admin. Batasnya ditegakkan server; di sini hanya menata tampilan. */
const NAMA_PERAN = { murid: 'Murid/Member', guru: 'Guru/Admin', admin: 'Super Admin' };
const staf = m => !!m && (m.role === 'admin' || m.role === 'guru'), sayaGuru = () => !!Sesi.me && Sesi.me.role === 'guru';
const punyaIzin = k => !!Sesi.me && (Sesi.me.role === 'admin' || (Sesi.me.role === 'guru' && (Sesi.me.izin || []).includes(k)));
const mengajar = id => !sayaGuru() || (Sesi.me.ajar || []).some(x => x === 'semua' || x === id);
const belumMember = m => !!m && !staf(m) && (m.status === 'Menunggu' || m.status === 'Ditolak');
const Sesi = {
  me: null, tiket: null,
  muat() {
    this.tiket = simpanan.ambil('kk_tiket', sessionStorage) || simpanan.ambil('kk_tiket'); const s = simpanan.ambil('kk_sesi', sessionStorage) || simpanan.ambil('kk_sesi'); if (!s || !s.token) return;
    const mt = s.me && s.me.pin && s.me.pin.menit, g = simpanan.ambil('kk_gerak', sessionStorage); if (mt && g && Date.now() - g > mt * 6e4) return this.tutupTab(s.me);      // tab dipulihkan browser setelah lama ditinggal: minta PIN dulu
    API.token = s.token; this.me = s.me;
  },
  /* akun ber-PIN: token sesi hanya hidup di tab ini. Yang tersisa di perangkat hanya tiket, yang tidak berguna tanpa PIN. */
  taruh() { const diTab = staf(this.me) || !!this.me.pin; simpanan.taruh('kk_sesi', { token: API.token, me: this.me }, diTab ? sessionStorage : localStorage); if (this.me.pin) simpanan.buang('kk_sesi'); else if (!diTab) simpanan.buang('kk_sesi', sessionStorage); },
  simpanTiket(t, me) { this.buangTiket(); if (!t) return; this.tiket = { t, nama: me.nama, email: me.email, admin: !!me.admin || staf(me) }; simpanan.taruh('kk_tiket', this.tiket, this.tiket.admin ? sessionStorage : localStorage); this.ingat(me, { t }); },
  /* "Pernah masuk di perangkat ini": email, nama, dan tiket PIN (tidak berguna tanpa PIN). Kata sandi tidak pernah disimpan, akun guru dan admin tidak dicatat. */
  akun() { const a = simpanan.ambil('kk_akun'); return Array.isArray(a) ? a.filter(x => x && x.e) : []; },
  taruhAkun(a) { if (a.length) simpanan.taruh('kk_akun', a.slice(0, 4)); else simpanan.buang('kk_akun'); },
  ingat(me, x) { if (!me || !me.email || me.admin || staf(me)) return; const a = this.akun(); this.taruhAkun([Object.assign({}, a.find(y => y.e === me.email), { e: me.email, n: me.nama }, x)].concat(a.filter(y => y.e !== me.email))); },
  lupakan(e) { this.taruhAkun(e ? this.akun().filter(x => x.e !== e) : []); },
  tiketMati() { const e = this.tiket && this.tiket.email; this.buangTiket(); if (e) this.taruhAkun(this.akun().map(x => x.e === e ? { e: x.e, n: x.n, g: x.g } : x)); return e || ''; },
  buangTiket() { this.tiket = null; simpanan.buang('kk_tiket'); simpanan.buang('kk_tiket', sessionStorage); },
  tutupTab(me) { API.token = ''; simpanan.buang('kk_sesi', sessionStorage); if (me) simpanan.buang('kk_' + me.id, sessionStorage); },
  perbaruiToken(t) { if (!this.me) return; API.token = t; this.taruh(); },
  mulai(d) { if (this.me && this.me.id !== d.me.id) Data.kosongkan(); API.token = d.token; this.me = d.me; this.taruh(); if (d.me.pin && d.tiket) this.simpanTiket(d.tiket, d.me); else { if (!d.me.pin && this.tiket) this.buangTiket(); this.ingat(d.me, d.me.pin ? {} : { t: undefined }); } },
  bersihkan() { Data.kosongkan(); simpanan.buang('kk_sesi'); simpanan.buang('kk_sesi', sessionStorage); API.token = ''; this.me = null; Object.keys(ST).forEach(k => delete ST[k]); },
  keluar() { this.bersihkan(); this.buangTiket(); location.hash = '#/'; toast('Anda sudah keluar.'); },
  berakhir() { if (!this.me) return; const dari = location.hash; this.bersihkan(); Kunci.lepas(false); toast('Sesi berakhir. Silakan masuk lagi.', 'er'); if (/^#\/[ma]\//.test(dari)) location.hash = '#/masuk?ke=' + encodeURIComponent(dari.slice(2)); else Router.tampil(); },
  boot() { return Data.intip('auth.boot', {}) || null; },
  rumah() { return belumMember(this.me) ? 'pendaftaran' : staf(this.me) ? 'a/beranda' : 'm/beranda'; }
};
const situs = () => { const b = Sesi.boot(), p = Data.intip('publik.beranda', {}), l = Data.intip('publik.landing', {}); return (p && p.situs) || (b && b.situs) || (l && l.situs) || { NAMA_SITUS: NAMA }; };
const lencanaMenu = k => { const b = Sesi.boot(); return b && b.badge ? k.split('+').reduce((a, x) => a + (b.badge[x] || 0), 0) : 0; };

/* proyek klien: pengelola melihat semuanya; anggota tim hanya proyek yang ditugaskan kepadanya. Tersembunyi selama server belum v1.8. */
const timProyek = () => punyaIzin('proyek') || !!(Sesi.me && Sesi.me.tim), aturProyek = () => punyaIzin('proyek'), uangInvoice = () => punyaIzin('pembayaran');
const MENU_PROYEK = [[null, 'Proyek Klien', '', () => timProyek() || uangInvoice()], ['a/proyek', 'Ringkasan', 'folder-open', timProyek, 'proyek'], ['a/klien', 'Manajemen Klien', 'contact', aturProyek], ['a/pipeline', 'Pipeline', 'square-kanban', timProyek], ['a/invoice', 'Invoice Proyek', 'file-text', uangInvoice], ['a/rilis', 'Release Vault', 'archive', timProyek], ['a/tutorial', 'Instalasi & Tutorial', 'wrench', aturProyek], ['a/purnajual', 'Purna Jual', 'life-buoy', timProyek, 'tiket']].map(x => ({ [x[0] ? 'r' : 'g']: x[0] || x[1], l: x[1], i: x[2], b: x[4], boleh: () => !serverLama(1, 8) && x[3]() }));

/* ================= ROUTER ================= */
const Hal = {}, ST = {}, MENU = {
  murid: [{ r: 'm/beranda', l: 'Beranda', i: 'house', bawah: 1 }, { r: 'm/kelas', l: 'Kelas', i: 'graduation-cap', bawah: 2 }, { r: 'm/proyek', l: 'Proyek Saya', lb: 'Proyek', i: 'folder-open', b: 'proyek', bawah: 4, boleh: () => Sesi.me.klien }, { r: 'm/pesanan', l: 'Pesanan', i: 'shopping-bag', b: 'pesanan', bawah: 3 }, { r: 'm/absensi', l: 'Absensi', i: 'calendar-check' }, { r: 'm/rapor', l: 'Rapor', i: 'chart-column', bawah: 4 }, { r: 'm/testimoni', l: 'Testimoni', i: 'message-square-quote' }, { r: 'm/panduan', l: 'Panduan', i: 'book-open' }, { r: 'm/profil', l: 'Profil', i: 'user', bawah: 5 }],
  admin: [{ r: 'a/beranda', l: 'Beranda', i: 'layout-dashboard', bawah: 1 }, { r: 'a/pesanan', l: 'Pembayaran', lb: 'Pesanan', i: 'receipt-text', b: 'pesanan', bawah: 3 }, { r: 'a/tagihan', l: 'Tagihan', i: 'wallet' }, { r: 'a/pengguna', l: 'Pengguna', i: 'users', b: 'pendaftar', bawah: 4 }, { r: 'a/kartu', l: 'Kartu Identitas', i: 'id-card' }, { r: 'a/laporan', l: 'Laporan', i: 'chart-column', bawah: 5 }, ...MENU_PROYEK, { g: 'Konten' }, { r: 'a/kelas', l: 'Kelas', i: 'graduation-cap', b: 'esai+karya', bawah: 2 }, { r: 'a/produk', l: 'Produk', i: 'package' }, { r: 'a/blog', l: 'Blog', i: 'newspaper' }, { r: 'a/konten', l: 'Halaman Situs', i: 'panels-top-left' }, { r: 'a/landing', l: 'Studio Landing', i: 'wand-sparkles', b: 'testimoni' }, { g: 'Komunikasi' }, { r: 'a/pesan', l: 'Pesan Masuk', i: 'inbox', b: 'pesan' }, { r: 'a/cs', l: 'CS AI', i: 'headset' }, { r: 'a/crm', l: 'Kontak & Notifikasi', i: 'megaphone' }, { r: 'a/pengaturan', l: 'Pengaturan', i: 'settings' }, { r: 'a/panduan', l: 'Panduan', i: 'book-open' }],
  /* iz: hanya tampil bila Super Admin memberi izin itu; iz: 1 = bila ada izin apa pun */
  guru: [{ r: 'a/beranda', l: 'Beranda', i: 'layout-dashboard', bawah: 1 }, { r: 'a/kelas', l: 'Kelas', i: 'graduation-cap', b: 'esai+karya', bawah: 2 }, { r: 'a/pengguna', l: 'Murid', i: 'users', b: 'pendaftar', bawah: 3 }, { r: 'a/laporan', l: 'Laporan', i: 'chart-column', bawah: 4 }, { r: 'a/blog', l: 'Blog', i: 'newspaper' }, ...MENU_PROYEK, { g: 'Tugas Admin', iz: 1 }, { r: 'a/pesanan', l: 'Pembayaran', i: 'receipt-text', b: 'pesanan', iz: 'pembayaran' }, { r: 'a/tagihan', l: 'Tagihan', i: 'wallet', iz: 'pembayaran' }, { r: 'a/produk', l: 'Produk', i: 'package', iz: 'produk' }, { r: 'a/konten', l: 'Halaman Situs', i: 'panels-top-left', iz: 'konten' }, { r: 'a/pesan', l: 'Pesan Masuk', i: 'inbox', b: 'pesan', iz: 'pesan' }, { g: 'Akun' }, { r: 'a/pengaturan', l: 'Akun Saya', lb: 'Akun', i: 'user', bawah: 5 }, { r: 'a/panduan', l: 'Panduan', i: 'book-open' }]
};
const menuSaya = t => menuPeran(t).filter(x => !x.boleh || x.boleh()).map(x => x.r === 'm/rapor' && Sesi.me.klien ? Object.assign({}, x, { bawah: 0 }) : x);      // klien proyek: Rapor pindah dari menu bawah HP ke laci
const menuPeran = t => !sayaGuru() ? MENU[t === 'a' ? 'admin' : 'murid'] : t === 'a' ? MENU.guru.filter(x => !x.iz || (x.iz === 1 ? (Sesi.me.izin || []).length : punyaIzin(x.iz))) : MENU.murid.filter(x => x.r !== 'm/testimoni');
const naskah = {};
const naskahSiap = {};
function muatNaskah(u) { return naskah[u] || (naskah[u] = new Promise((ok, gagal) => { const s = document.createElement('script'); s.src = u + '?v=' + VERSI; s.onload = () => { naskahSiap[u] = 1; ok(); }; s.onerror = () => { delete naskah[u]; gagal(new ApiError('JARINGAN', 'Berkas aplikasi gagal dimuat. Periksa koneksi lalu coba lagi.')); }; document.head.append(s); })); }
const NASKAH_TATA = { m: ['js/grafik.js', 'js/murid.js', 'js/ujian.js', 'js/kartu.js', 'js/klien.js', 'js/panduan.js'], a: ['js/grafik.js', 'js/admin.js', 'js/editor.js', 'js/asesmen.js', 'js/blog.js', 'js/kartu.js', 'js/studio.js', 'js/klien.js', 'js/proyek.js', 'js/panduan.js'] }, NASKAH_HAL = { panduan: ['js/panduan.js'], blog: ['js/blog.js'] };
const Router = {
  seq: 0, kini: null, pertama: true, tunda: false,
  urai(h) { const [jalur, q] = String(h || '').replace(/^#\/?/, '').split('?'), s = jalur.split('/').filter(Boolean).map(x => { try { return decodeURIComponent(x); } catch (e) { return x; } }), pri = s[0] === 'm' || s[0] === 'a'; return { tata: pri ? s[0] : 'p', kunci: pri ? s.slice(0, 2).join('/') : s[0] || 'beranda', id: s[pri ? 2 : 1] || '', q: Object.fromEntries(new URLSearchParams(q || '')) }; },
  async tampil(o) {
    o = o || {}; const seq = ++this.seq, r = this.urai(location.hash), basi = () => seq !== this.seq;
    if (r.tata !== 'p' && !Sesi.me) return location.replace('#/masuk?ke=' + encodeURIComponent(location.hash.replace(/^#\/?/, '')));
    if (r.tata !== 'p' && belumMember(Sesi.me)) return location.replace('#/pendaftaran');
    if (r.tata === 'a' && !staf(Sesi.me)) return location.replace('#/m/beranda'); if (r.tata === 'a' && !menuSaya('a').some(x => x.r === r.kunci) && Sesi.me.role !== 'admin') return location.replace('#/a/beranda');
    if (!o.diam) { Modal.tutup(true); this.lepas(); }
    Kerangka.pasang(r); const isi = $('#isi'); let waktu = null;
    const kerangka = h => { waktu = setTimeout(() => { if (!basi()) { isi.innerHTML = String((h && h.awal && h.awal({ id: r.id, q: r.q })) || Rangka(h && h.rangka)); if (!o.tetap) scrollTo(0, 0); } }, 90); };
    try {
      const nk = NASKAH_TATA[r.tata] || NASKAH_HAL[r.kunci]; if (nk && !nk.every(u => naskahSiap[u])) { kerangka(); await Promise.all(nk.map(muatNaskah)); clearTimeout(waktu); if (basi()) return; Kerangka.pasang(r); }
      const h = Hal[r.kunci] || Hal['404'], ks = r.kunci + '/' + r.id, c = { id: r.id, q: r.q, kunci: r.kunci, st: ST[ks] || (ST[ks] = {}), basi, h }; if (r.q.t && !o.diam && !o.tetap) c.st.tab = r.q.t;      // tautan ke satu tab selalu membuka tab itu, bukan tab terakhir
      const minta = h.muat ? h.muat(c) : []; Data.dipakai = new Set(); let d = minta.map(x => Data.intip(x[0], x[1]));
      const janji = minta.map(x => Data.ambil(x[0], x[1]));
      if (d.some(x => x === undefined)) { if (!o.diam) kerangka(h); d = await Promise.all(janji); clearTimeout(waktu); if (basi()) return; }
      this.kini = c; c.data = d; this.lukis(c, o);
    } catch (e) { clearTimeout(waktu); if (basi()) return; if (o.diam && this.kini) return toast(e.message, 'er'); this.kini = null; isi.innerHTML = String(H`<div class="${r.tata === 'p' ? 'wadah' : ''}">${Kosong('cloud-off', e.code === 'NOT_FOUND' ? 'Tidak ditemukan' : 'Halaman belum bisa dimuat', e.message, H`<button class="tbl" data-klik="cobaLagi">Coba lagi</button><a class="tbl g" href="#/">Ke beranda</a>`)}</div>`); if (!(e instanceof ApiError)) console.error(e); }
  },
  lukis(c, o) {
    const isi = $('#isi'), w = document.createElement('div'); w.className = 'isi-hal' + (o.diam ? ' diam' : ''); TBL_BERSIH(); this.tunda = this.kotor = false; c.peta = {}; (c.h.muat ? c.h.muat(c) : []).forEach((x, i) => { c.peta[Data.k(x[0], x[1])] = c.data[i]; });
    w.innerHTML = String(c.h.gambar(c, ...c.data)); isi.replaceChildren(w); isi.classList.remove('redup'); c.el = w;
    document.title = (typeof c.h.judul === 'function' ? c.h.judul(c, ...c.data) : c.h.judul || '') + ' · ' + (situs().NAMA_SITUS || NAMA);
    if (!o.diam) { if (!o.tetap) scrollTo(0, 0); if (!this.pertama) isi.focus({ preventScroll: true }); this.pertama = false; }
    if (Kerangka.tata === 'p') gambarKaki(); if (typeof CS !== 'undefined') CS.pasang();
    if (c.h.siap) c.h.siap(c, ...c.data);
    if (Kerangka.tata !== 'p') this.siapkanNanti();
  },
  siapkanNanti: debounce(() => Router.siapkanMenu(), 250),                              // dijadwalkan setiap selesai pindah halaman; hanya mengambil yang belum ada
  lepas() { const c = this.kini; if (c && c.h.lepas) c.h.lepas(c); this.kini = null; },
  /* gambar ulang halaman yang sama tanpa kedip; ditunda bila pengguna sedang mengetik atau dialog terbuka */
  segarkanDiam: debounce(() => { const c = Router.kini, f = document.activeElement; if (!c) return; Kerangka.lencana(); if (typeof c.h.tanpaSegar === 'function' ? c.h.tanpaSegar(c) : c.h.tanpaSegar) return; if (Router.kotor || Modal.aktif() || (f && f.closest('#isi') && /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName))) { Router.tunda = true; return; } Router.gambarUlang(); }, 120),
  /* klik tab atau saringan selalu langsung terlihat: bila data sedang diperbarui, pakai yang tampil sekarang lalu ganti begitu yang baru datang */
  gambarUlang() {
    this.tunda = false; const c = this.kini; if (!c) return this.tampil({ tetap: true });
    const minta = c.h.muat ? c.h.muat(c) : [], kurang = minta.filter(x => Data.intip(x[0], x[1]) === undefined); if (kurang.some(x => !(Data.k(x[0], x[1]) in c.peta))) return this.tampil({ diam: true, tetap: true });
    c.data = minta.map(x => { const v = Data.intip(x[0], x[1]); return v === undefined ? c.peta[Data.k(x[0], x[1])] : v; }); this.lukis(c, { diam: true, tetap: true }); Kerangka.lencana();
    if (kurang.length) Promise.all(kurang.map(x => Data.ambil(x[0], x[1], { latar: true }))).then(() => { if (this.kini === c && kurang.every(x => Data.intip(x[0], x[1]) !== undefined)) this.segarkanDiam(); });
  },
  muatKini() { const c = this.kini; return c && c.h.muat ? c.h.muat(c) : []; },
  mintaUntuk(hash) { const r = this.urai(hash), h = Hal[r.kunci]; return h && h.muat && !(r.tata !== 'p' && (!Sesi.me || belumMember(Sesi.me))) ? h.muat({ id: r.id, q: r.q, st: ST[r.kunci + '/' + r.id] || {} }) : []; },
  siapkanMenu() { if (!Sesi.me || belumMember(Sesi.me) || !this.kini || document.hidden) return; const m = menuSaya(staf(Sesi.me) ? 'a' : 'm'), d = [['auth.boot', {}]]; m.forEach(x => { if (x.i && Hal[x.r]) d.push(...this.mintaUntuk('#/' + x.r)); }); Data.siapkan(d); }
};
/* sinyal niat: kursor/jari menyentuh tautan → data diambil sebelum klik */
const niat = {};
['mouseover', 'touchstart', 'focusin'].forEach(ev => document.addEventListener(ev, e => { const a = e.target.closest && e.target.closest('a[href^="#/"]'); if (!a) return; const h = a.getAttribute('href'); if (Date.now() - (niat[h] || 0) < 20000) return; niat[h] = Date.now(); const n = NASKAH_TATA[h.slice(2, 3)]; if (n && h[3] === '/' && Sesi.me) n.forEach(u => muatNaskah(u).catch(() => { })); const q = NASKAH_HAL[Router.urai(h).kunci]; if (q && !Hal[Router.urai(h).kunci]) return Promise.all(q.map(muatNaskah)).then(() => Data.siapkan(Router.mintaUntuk(h))).catch(() => { }); Data.siapkan(Router.mintaUntuk(h)); }, { passive: true }));

/* true bila backend di Apps Script belum diperbarui ke versi yang diminta */
const berkasServer = b => [(b && b.kurang) || [], (b && b.lama) || []].map(x => x.join(', ')).join('|');      // berkas backend yang kurang | yang versi lama
const serverLama = (a, b) => { const v = String((Sesi.boot() || {}).versi || '').split('.').map(Number); return v.length > 1 && (v[0] < a || (v[0] === a && v[1] < b)); };
/* baca & tulis dari halaman */
const T = (a, p, o) => API.panggil(a, p, o);
/* simpan, lalu layar langsung memakai data terbaru dalam SATU perjalanan jaringan */
async function kirim(a, p, o) {
  o = o || {}; const sesudah = (o.sesudah || Router.muatKini()).filter(x => x[0].indexOf('publik.') !== 0); if (Sesi.me && !sesudah.some(x => x[0] === 'auth.boot')) sesudah.push(['auth.boot', {}]);
  const d = await T(a, p, { sesudah: sesudah.slice(0, 8) }); if (o.pesan) toast(typeof o.pesan === 'function' ? o.pesan(d) : o.pesan, 'ok'); if (o.tutup !== false) Modal.tutup(true); if (o.gambar !== false) Router.gambarUlang(); return d;
}

/* layar berubah dulu, server menyusul: "ubah" mengubah salinan data yang sedang tampil. Bila server menolak, tampilan kembali seperti semula. */
async function dulukan(ubah, kerja) {
  const c = Router.kini, minta = Router.muatKini(), K = minta.map(x => Data.k(x[0], x[1])), lama = K.map(k => Data.c[k]), salin = c.data.map(d => JSON.parse(JSON.stringify(d))); ubah(...salin);
  K.forEach((k, i) => { if (!lama[i] || lama[i].tulis) return; Data.gugur(k); Data.c[k] = { d: salin[i], t: Date.now(), h: '' }; }); Router.gambarUlang();
  try { return await kerja(); } catch (e) { K.forEach((k, i) => { if (Data.c[k] && Data.c[k].d === salin[i]) Data.c[k] = lama[i]; }); if (Router.kini === c) Router.gambarUlang(); throw e; }
}

/* ================= KOMPONEN ================= */
function toast(t, k) { let b = $('.toasts'); if (!b) { b = document.createElement('div'); b.className = 'toasts'; b.setAttribute('role', 'status'); b.setAttribute('aria-live', 'polite'); } (Kunci.d || Modal.aktif() || document.body).append(b); const e = document.createElement('div'); e.className = 'toast ' + (k || ''); e.innerHTML = String(H`${ikon(k === 'er' ? 'circle-alert' : 'circle-check')}<span>${t}</span>`); b.append(e); while (b.children.length > 3) b.firstChild.remove(); setTimeout(() => e.remove(), k === 'er' ? 6000 : 3500); }
const Kosong = (i, j, t, a) => H`<div class="kosong"><span class="bulat">${ikon(i, 'l')}</span><h3>${j}</h3>${t && H`<p>${t}</p>`}${a && H`<div class="baris" style="justify-content:center">${a}</div>`}</div>`;
const rk = (h, w) => H`<div class="rk" style="height:${h}px;width:${w || '100%'}"></div>`;
const Rangka = t => t === 'produk' ? H`<div class="wadah seksi grid kisi3">${[1, 2, 3, 4, 5, 6].map(() => H`<div class="kartu pad tumpuk">${rk(150)}${rk(18, '80%')}${rk(14, '50%')}${rk(40)}</div>`)}</div>` : t === 'publik' ? H`<div class="wadah seksi tumpuk lega">${rk(120)}${rk(260)}</div>` : H`<div class="tumpuk lega" aria-busy="true">${rk(34, '45%')}<div class="kisist">${[1, 2, 3, 4].map(() => rk(96))}</div>${rk(300)}</div>`;
const STATUS = { 'Menunggu Bayar': 'awas', Terlambat: 'bahaya', Ditolak: 'bahaya', 'Menunggu Verifikasi': 'info', Menunggu: 'awas', Lunas: 'ok', Aktif: 'ok', Terverifikasi: 'ok', Gratis: 'ok', Terbit: 'ok', Draf: '', Arsip: '', Selesai: 'ok', Berjalan: 'info', 'Belum Mulai': '', 'Menunggu Nilai': 'awas', Kedaluwarsa: 'bahaya', Hadir: 'ok', Izin: 'info', 'Tidak Hadir': 'bahaya', Dibuka: 'ok', 'Akan datang': 'info', Baru: 'awas', Dibaca: 'info', Dibalas: 'ok', Terjawab: 'ok', 'Perlu Dijawab': 'awas', Nonaktif: 'bahaya', Terkirim: 'ok', Gagal: 'bahaya', Antri: 'awas', Diproses: 'info', Sah: 'ok', Dicabut: 'bahaya', Terdaftar: 'ok', 'Tidak Terdaftar': 'bahaya', Dihentikan: '', Disetujui: 'ok', Revisi: 'awas', 'Perlu Revisi': 'awas', Lengkap: 'ok', 'Belum lengkap': 'awas', 'Belum mengisi': '', Diajukan: 'awas', Dikerjakan: 'info', 'Di luar cakupan': '', 'Menunggu Klien': 'awas', 'Menunggu konfirmasi': 'awas', Diterima: 'ok', Mendesak: 'bahaya', Garansi: 'ok', Perawatan: 'info', 'Masa pengerjaan': '', 'Di luar garansi': 'awas', 'Belum dibayar': 'awas', Final: 'ok', 'Uji coba': '', Batal: '' };
const lencana = s => s ? H`<span class="lcn ${STATUS[s] || ''}">${s}</span>` : '';
const Bar = p => H`<div class="bar" role="img" aria-label="${p} persen"><i style="width:${Math.min(100, p)}%"></i></div>`;
const Stat = (l, v, k, i, e) => H`<div class="kartu stat"><div class="tumpuk" style="gap:2px"><span class="kecil tebal">${l}</span><b class="angka">${v}</b></div><span class="bulat ${e ? 'e' : ''}">${ikon(i)}</span><small>${k}</small></div>`;
const Judul = (j, t, a) => H`<header class="jdl"><div class="isi1"><h1>${j}</h1>${t && H`<p>${t}</p>`}</div>${a && H`<div class="baris">${a}</div>`}</header>`;
const Tab = (daftar, on, klik) => H`<div class="tab" role="tablist">${daftar.map(t => H`<button role="tab" aria-selected="${t[0] === on ? 'true' : 'false'}" class="${t[0] === on ? 'on' : ''}" data-klik="${klik || 'tab'}" data-v="${t[0]}">${t[2] && ikon(t[2], 's')}${t[1]}${t[3] ? H`<span class="bdg">${t[3]}</span>` : ''}</button>`)}</div>`;
const Chips = (daftar, on, klik) => H`<div class="chips">${daftar.map(t => { const [v, l] = Array.isArray(t) ? t : [t, t]; return H`<button class="chip ${v === on ? 'on' : ''}" aria-pressed="${v === on ? 'true' : 'false'}" data-klik="${klik}" data-v="${v}">${l}</button>`; })}</div>`;
/* bagian atas beranda: sapaan, kartu utama, ringkasan, akses cepat. Di HP tersusun seperti aplikasi, di PC berdampingan. */
const salam = () => { const j = +wib().slice(11, 13); return j < 4 || j > 17 ? 'Selamat malam' : j < 11 ? 'Selamat pagi' : j < 15 ? 'Selamat siang' : 'Selamat sore'; };
const Sapaan = (n, a) => H`<header class="jdl sapa"><div class="isi1"><p>${salam()},</p><h1>${n}</h1></div>${a}</header>`;
const Hiasan = n => mentah(`<svg class="hias" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="perak-${n}" gradientUnits="userSpaceOnUse" x1="3" y1="2" x2="21" y2="22"><stop stop-color="#fff"/><stop offset=".4" stop-color="#A9CBD0"/><stop offset=".62" stop-color="#F3FAFB"/><stop offset="1" stop-color="#86B3B9"/></linearGradient></defs><g fill="none" stroke="url(#perak-${n})" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round">${(window.IKON || {})[n] || ''}</g></svg>`);
const Utama = o => H`<section class="utama">${Hiasan(o.hias)}<p class="lb">${ikon(o.ikon)} ${o.label}</p><h2>${o.judul}</h2>${o.isi}<a class="panah" href="${o.ke}" aria-label="${o.aria}">${ikon('arrow-right')}</a></section>`;
const Ringkasan = (j, ke, l, isi) => H`<section class="kartu pad ringkas"><div class="baris antara"><h2>${j}</h2><a class="taut" href="${ke}">${l}</a></div><div class="kisist">${isi}</div></section>`;
const AksesCepat = d => H`<section class="akses sempit"><h2>Akses Cepat</h2><div>${d.map(x => H`<a href="#/${x[0]}"><span>${ikon(x[1])}${x[3] ? H`<i class="bdg">${x[3] > 99 ? '99+' : x[3]}</i>` : ''}</span>${x[2]}</a>`)}</div></section>`;
/* lonceng di kepala HP: hal yang menunggu, dari angka yang sama dengan lencana menu */
const LONCENG = { guru: [['esai', 'a/kelas?t=esai', 'pen-line', 'jawaban esai belum dinilai'], ['karya', 'a/kelas?t=karya', 'award', 'unjuk karya menunggu diperiksa'], ['pendaftar', 'a/pengguna', 'user-check', 'pendaftar menunggu persetujuan'], ['pesanan', 'a/pesanan', 'receipt-text', 'pembayaran menunggu diperiksa'], ['pesan', 'a/pesan', 'inbox', 'pesan baru dari pengunjung'], ['proyek', 'a/proyek', 'pen-line', 'revisi klien belum ditanggapi'], ['tiket', 'a/purnajual', 'life-buoy', 'permintaan bantuan baru']], admin: [['pendaftar', 'a/pengguna', 'user-check', 'pendaftar menunggu persetujuan'], ['pesanan', 'a/pesanan', 'receipt-text', 'pembayaran menunggu diperiksa'], ['pesan', 'a/pesan', 'inbox', 'pesan baru dari pengunjung'], ['esai', 'a/kelas?t=esai', 'pen-line', 'jawaban esai belum dinilai'], ['karya', 'a/kelas?t=karya', 'award', 'unjuk karya menunggu diperiksa'], ['testimoni', 'a/landing?b=testimoni', 'message-square-quote', 'testimoni member menunggu diperiksa'], ['proyek', 'a/proyek', 'pen-line', 'revisi klien belum ditanggapi'], ['tiket', 'a/purnajual', 'life-buoy', 'permintaan bantuan baru']], murid: [['pesanan', 'm/pesanan', 'wallet', 'tagihan belum dibayar'], ['proyek', 'm/proyek', 'folder-open', 'hal di proyek menunggu Anda']] };
const isiLonceng = () => (LONCENG[Sesi.me && Sesi.me.role] || []).map(x => [lencanaMenu(x[0]), ...x.slice(1)]).filter(x => x[0]);
const Catatan = (t, k, i) => H`<div class="note ${k || ''}">${ikon(i || (k === 'ok' ? 'circle-check' : k ? 'triangle-alert' : 'info'))}<div>${t}</div></div>`;
function Halaman(hal, n, klik) { if (n < 2) return ''; const a = []; for (let i = 1; i <= n; i++) if (i === 1 || i === n || Math.abs(i - hal) < 2) a.push(i); else if (a[a.length - 1] !== 0) a.push(0); return H`<nav class="hal" aria-label="Halaman"><button data-klik="${klik}" data-v="${hal - 1}" ${hal === 1 ? mentah('disabled') : ''} aria-label="Sebelumnya">${ikon('chevron-left', 's')}</button>${a.map(i => i ? H`<button class="${i === hal ? 'on' : ''}" data-klik="${klik}" data-v="${i}">${i}</button>` : '…')}<button data-klik="${klik}" data-v="${hal + 1}" ${hal === n ? mentah('disabled') : ''} aria-label="Berikutnya">${ikon('chevron-right', 's')}</button></nav>`; }

/* ================= NASKAH BERFORMAT (hasil editor) =================
   Diawali penanda NASKAH; tulisan tanpa penanda itu tetap teks biasa. Server sudah membersihkannya, di sini dibersihkan sekali lagi sebelum ditampilkan: hanya tag dan gaya di daftar ini yang lolos. */
const NASKAH = '<div class="nk">', bernaskah = s => String(s || '').indexOf(NASKAH) === 0;
const NK_TAG = { P: 'p', DIV: 'p', H1: 'h2', H2: 'h2', H3: 'h3', H4: 'h4', H5: 'h4', H6: 'h4', B: 'b', STRONG: 'b', I: 'i', EM: 'i', U: 'u', INS: 'u', S: 's', STRIKE: 's', DEL: 's', SUB: 'sub', SUP: 'sup', UL: 'ul', OL: 'ol', LI: 'li', BLOCKQUOTE: 'blockquote', PRE: 'pre', CODE: 'code', A: 'a', IMG: 'img', BR: 'br', HR: 'hr', TABLE: 'table', THEAD: 'thead', TBODY: 'tbody', TR: 'tr', TH: 'th', TD: 'td', SPAN: 'span', FONT: 'span' };
const NK_BUANG = /^(script|style|iframe|object|embed|noscript|template|svg|math|textarea|select|title|head|form|button|audio|video)$/i, NK_BLOK = /^(p|h[2-4]|ul|ol|blockquote|pre|table)$/, NK_HURUF = { arial: 'Arial,sans-serif', verdana: 'Verdana,sans-serif', georgia: 'Georgia,serif', 'times new roman': 'Times New Roman,serif', 'courier new': 'Courier New,monospace' };
const escT = s => String(s).replace(/[&<>\u00a0]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c] || '&nbsp;'));
function gayaNk(e, t, cara) {
  const s = e.style, o = [], w = v => { const m = /^rgb\((\d+), ?(\d+), ?(\d+)\)$/.exec(v); return m ? m.slice(1).map(Number) : null; }, px = /^([\d.]+)(px|pt)$/.exec(s.fontSize || ''), rata = s.textAlign || (e.getAttribute('align') || '').toLowerCase(), warna = w(s.color), latar = w(s.backgroundColor), f = NK_HURUF[(s.fontFamily || '').split(',')[0].replace(/["']/g, '').trim().toLowerCase()];
  if (/^(left|right|center|justify)$/.test(rata)) o.push('text-align:' + rata);
  if (warna && !(cara === 'tempel' && Math.max(...warna) < 60)) o.push((cara === 'tampil' ? '--c:' + warna.join(' ') + ';' : '') + 'color:rgb(' + warna.join(',') + ')'); if (latar && !(cara === 'tempel' && Math.min(...latar) > 240)) o.push((cara === 'tampil' ? '--l:1;' : '') + 'background-color:rgb(' + latar.join(',') + ')');
  if (px) { const n = Math.round(px[1] * (px[2] === 'pt' ? 4 / 3 : 1) * 10) / 10; if (n >= 10 && n <= 60 && !(cara === 'tempel' && n > 13 && n < 17.5)) o.push('font-size:' + n + 'px'); } if (f && cara !== 'tempel') o.push('font-family:' + f);
  if (/^[1-3](\.\d{1,2})?$/.test(s.lineHeight) && cara !== 'tempel') o.push('line-height:' + s.lineHeight); const m = /^(\d{1,2})em$/.exec(s.marginLeft); if (m && m[1] <= 20 && +m[1]) o.push('margin-left:' + m[1] + 'em'); const l = /^([\d.]+)%$/.exec(s.width); if (l && l[1] >= 5 && l[1] <= 100) o.push('width:' + Math.round(l[1]) + '%');
  if (t !== 'b' && /^(bold|[67]00)$/.test(s.fontWeight)) o.push('font-weight:bold'); if (t !== 'i' && s.fontStyle === 'italic') o.push('font-style:italic'); const g = (s.textDecorationLine || s.textDecoration || '').match(/underline|line-through/g); if (g && !/^[us]$/.test(t)) o.push('text-decoration:' + g.join(' '));
  return o.length ? ' style="' + o.join(';') + '"' : '';
}
function atributNk(t, e, cara) {
  if (t === 'br' || t === 'hr') return ''; let s = gayaNk(e, t, cara); const a = n => (e.getAttribute(n) || '').trim();
  if (t === 'a') { const h = a('href'); return /^(https?:\/\/[^\s"'<>]+|mailto:[^\s"'<>]+|tel:[\d+ -]+|#\/[\w/?=&%.-]*)$/i.test(h) ? ' href="' + esc(h) + '"' + (h[0] === '#' ? '' : ' target="_blank" rel="noopener"') : null; }
  if (t === 'img') { const g = a('data-g'), u = a('src'), ada = /^[\w-]{20,80}$/.test(g); if (!ada && (cara === 'tempel' || !/^https:\/\//i.test(u))) return null; const aman = /^https:\/\//i.test(u) || /^data:image\/(png|jpeg|webp|svg\+xml)[;,]/i.test(u); return (ada ? ' data-g="' + g + '"' : '') + (aman ? ' src="' + esc(u) + '"' : '') + ' alt="' + esc(a('alt').slice(0, 200)) + '"' + s + (cara === 'tampil' ? ' loading="lazy" decoding="async" referrerpolicy="no-referrer"' : ''); }
  if (t === 'td' || t === 'th') ['colspan', 'rowspan'].forEach(k => { if (/^([2-9]|1\d|20)$/.test(a(k))) s += ' ' + k + '="' + a(k) + '"'; }); return s;
}
/* cara: 'tampil' (untuk dibaca), 'tempel' (dari Word atau situs lain), kosong (untuk disimpan) */
function bersihNaskah(v, cara) {
  const D = new DOMParser().parseFromString(String(v || ''), 'text/html'), buka = []; let o = ''; const tutup = i => { while (buka.length > i) o += '</' + buka.pop() + '>'; };
  const jalan = n => {
    if (n.nodeType === 3) { o += escT(n.nodeValue); return; } if (n.nodeType !== 1 || NK_BUANG.test(n.tagName)) return; let t = NK_TAG[n.tagName]; const anak = () => [...n.childNodes].forEach(jalan);
    if (!t || (n.tagName === 'DIV' && $('p,div,h1,h2,h3,h4,h5,h6,ul,ol,table,pre,blockquote', n))) return anak(); if (t === 'b' && /^(normal|400)$/.test(n.style.fontWeight)) t = 'span'; const a = atributNk(t, n, cara); if (a === null || (t === 'span' && !a)) return anak(); if (/^(br|hr|img)$/.test(t)) { o += '<' + t + a + '>'; return; }
    if (NK_BLOK.test(t)) { const p = buka.lastIndexOf('p'); if (p > Math.max(...['li', 'td', 'th', 'blockquote'].map(x => buka.lastIndexOf(x)))) tutup(p); } const i = buka.length; buka.push(t); o += '<' + t + a + '>'; anak(); if (buka[i] === t) tutup(i);
  };
  [...D.body.childNodes].forEach(x => x.nodeType === 1 && x.className === 'nk' ? [...x.childNodes].forEach(jalan) : jalan(x)); tutup(0); return o.replace(/<p[^>]*><\/p>/g, '');
}
/* menampilkan tulisan: naskah berformat, atau teks biasa persis seperti sebelumnya */
const Naskah = (v, kls) => bernaskah(v) ? H`<div class="nk ${kls || ''}">${mentah(bersihNaskah(v, 'tampil'))}</div>` : v ? H`<p class="pra ${kls || ''}">${v}</p>` : '';

/* formulir */
let _no = 0;
function Isian(o) {
  const id = 'f' + (++_no), v = o.v === undefined || o.v === null ? '' : o.v, at = mentah((o.wajib ? ' required' : '') + (o.maks ? ' maxlength="' + o.maks + '"' : '') + (o.min !== undefined ? ' min="' + o.min + '"' : '') + (o.auto ? ' autocomplete="' + o.auto + '"' : '') + (o.mode ? ' inputmode="' + o.mode + '"' : '') + (o.mati ? ' disabled' : '') + (o.klik ? ' data-ubah="' + o.klik + '"' : ''));
  if (o.t === 'cek') return H`<label class="cek ${o.penuh ? 'penuh2' : ''}"><input type="checkbox" name="${o.n}" ${v ? mentah('checked') : ''}${at}> ${o.l}</label>`;
  const el = o.t === 'pilih' ? H`<select id="${id}" name="${o.n}"${at}>${(o.opsi || []).map(x => { const [a, b] = Array.isArray(x) ? x : [x, x]; return H`<option value="${a}" ${String(a) === String(v) ? mentah('selected') : ''}>${b}</option>`; })}</select>` : o.t === 'panjang' ? H`<textarea id="${id}" name="${o.n}" placeholder="${o.contoh || ''}" ${o.baris ? mentah('rows="' + o.baris + '"') : ''}${at}>${v}</textarea>` : H`<input id="${id}" name="${o.n}" type="${o.t || 'text'}" value="${v}" placeholder="${o.contoh || ''}"${at}>`;
  return H`<div class="isian ${o.penuh ? 'penuh2' : ''}" data-n="${o.n}"><label for="${id}">${o.l}</label>${el}${o.k && H`<small>${o.k}</small>`}<span class="er" role="alert"></span></div>`;
}
const Berkas = {};
const Unggah = o => { delete Berkas[o.n]; return H`<div class="isian ${o.penuh ? 'penuh2' : ''}" data-n="${o.n}">${o.l && H`<span class="lbl">${o.l}</span>`}<label class="jatuh" data-unggah="${o.n}" data-maks="${o.maks || 5}" ${o.lebar ? mentah('data-lebar="' + o.lebar + '"') : ''}${o.rapat ? mentah(' data-rapat="1"') : ''}><input type="file" hidden accept="${o.terima || 'image/*'}"><span class="pv">${o.v ? H`<img src="${o.v}" alt="Gambar saat ini">` : H`<span class="bulat">${ikon('cloud-upload')}</span>`}</span><b class="kecil">${o.teks || 'Seret berkas ke sini, atau klik untuk memilih'}</b><small class="k2">${o.k || 'JPG, PNG, atau WebP. Maks. ' + (o.maks || 5) + ' MB'}</small></label><span class="er" role="alert"></span></div>`; };
async function pilihBerkas(l, f) {
  const n = l.dataset.unggah, kotak = l.closest('.isian'), er = $('.er', kotak), maks = +l.dataset.maks; er.textContent = '';
  const boleh = $('input', l).accept, gbr = /^image\/(jpeg|png|webp)$/.test(f.type);
  if (!boleh.split(',').some(x => x.trim() === f.type || (x.trim() === 'image/*' && gbr) || f.name.toLowerCase().endsWith(x.trim()))) { er.textContent = 'Jenis berkas tidak didukung.'; return; }
  if (f.size > maks * 1048576 && !gbr) { er.textContent = 'Berkas lebih dari ' + maks + ' MB.'; return; }
  try {
    let b = f; if (gbr && l.dataset.rapat) b = await rapikanLogo(f) || f; else if (gbr && f.size > 350000) { const k = await kecilkan(f, +l.dataset.lebar); if (k && k.size < f.size) b = k; }                            // foto diperkecil dulu supaya unggah cepat
    if (b.size > maks * 1048576) { er.textContent = 'Berkas lebih dari ' + maks + ' MB.'; return; }
    const b64 = await new Promise((ok, g) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = g; r.readAsDataURL(b); });
    Berkas[n] = { nama: f.name, b64 }; $('.pv', l).innerHTML = gbr ? '<img alt="Pratinjau">' : String(H`<span class="bulat">${ikon('file-check')}</span>`); if (gbr) $('img', l).src = URL.createObjectURL(b); $('b', l).textContent = f.name;
  } catch (e) { er.textContent = 'Berkas tidak dapat dibaca.'; }
}
/* Logo: tepi kosong dipotong supaya tampil besar, latar transparan dipertahankan. */
async function rapikanLogo(f) {
  try {
    const g = await createImageBitmap(f), s = Math.min(1, 1600 / Math.max(g.width, g.height)), c = document.createElement('canvas'), w = c.width = Math.round(g.width * s), h = c.height = Math.round(g.height * s), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(g, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data, isi = i => d[i + 3] > 24 && (d[3] < 24 || Math.abs(d[i] - d[0]) + Math.abs(d[i + 1] - d[1]) + Math.abs(d[i + 2] - d[2]) > 36); let a = w, b = h, k = -1, m = -1;      // pembanding: warna sudut kiri atas
    for (let y = 0; y < h; y++) for (let z = 0; z < w; z++) if (isi((y * w + z) * 4)) { if (z < a) a = z; if (z > k) k = z; if (y < b) b = y; if (y > m) m = y; }
    if (k < a || m < b) return null;
    const lw = k - a + 1, lh = m - b + 1, r = Math.min(1, 240 / lh, 1000 / lw), o = document.createElement('canvas'); o.width = Math.max(1, Math.round(lw * r)); o.height = Math.max(1, Math.round(lh * r)); const q = o.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(c, a, b, lw, lh, 0, 0, o.width, o.height);
    return await new Promise(ok => o.toBlob(ok, 'image/png'));
  } catch (e) { return null; }
}
async function kecilkan(f, maks) { try { const g = await createImageBitmap(f), s = Math.min(1, (maks || 1600) / Math.max(g.width, g.height)), c = document.createElement('canvas'); c.width = Math.round(g.width * s); c.height = Math.round(g.height * s); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(g, 0, 0, c.width, c.height); return await new Promise(ok => c.toBlob(ok, 'image/jpeg', .85)); } catch (e) { return null; } }
function nilaiForm(f) { const o = {}; [...f.elements].forEach(e => { if (!e.name || e.disabled || e.type === 'file') return; if (e.type === 'checkbox') { if (e.dataset.banyak !== undefined) { (o[e.name] = o[e.name] || []); if (e.checked) o[e.name].push(e.value); } else o[e.name] = e.checked; } else if (e.type === 'radio') { if (e.checked) o[e.name] = e.value; } else o[e.name] = e.value; }); return o; }
function galatForm(f, e) {
  $$('.isian', f).forEach(x => { x.classList.remove('salah'); const s = $('.er', x); if (s) s.textContent = ''; });
  if (!e) return; let ada = null; Object.keys(e.fields || {}).forEach(k => { const x = $('.isian[data-n="' + k + '"]', f); if (!x) return; x.classList.add('salah'); $('.er', x).textContent = e.fields[k]; ada = ada || x; });
  if (ada) { const i = $('.edt-i', ada) || $('input,select,textarea', ada); if (i) i.focus(); } else tampilGalat(e);
}
function tampilGalat(e) {
  if (e.code === 'EMAIL') return Modal.buka({ judul: 'Verifikasi email dulu', isi: H`<p>${e.message}</p><p class="k2 kecil">Tidak menemukan emailnya? Periksa folder spam, atau kirim ulang.</p>`, kaki: H`<button class="tbl g" data-klik="tutup">Tutup</button><button class="tbl" data-klik="kirimVerifikasi">Kirim ulang tautan</button>` });
  toast(e.message || 'Terjadi kesalahan.', 'er'); if (!(e instanceof ApiError)) console.error(e);
}
const sibuk = (b, on) => { if (b) { b.classList.toggle('sibuk', on); if (on) b.setAttribute('aria-busy', 'true'); else b.removeAttribute('aria-busy'); } };

/* dialog */
const Modal = {
  d: null, aktif() { return this.d && this.d.open ? this.d : null; },
  buka(o) {
    this.tutup(true); const d = document.createElement('dialog'); d.className = o.kelas || (o.lebar ? 'lebar2' : ''); this.d = d; this.o = o; d.setAttribute('aria-label', o.judul);
    const isi = H`<div class="dk"><h3>${o.judul}</h3><button type="button" class="tik" data-klik="tutup" aria-label="Tutup">${ikon('x')}</button></div><div class="di">${o.isi}</div>${o.kaki && H`<div class="db">${o.kaki}</div>`}`;
    d.innerHTML = String(o.form ? H`<form data-kirim="${o.form}" novalidate style="display:contents">${isi}</form>` : isi);
    d.addEventListener('close', () => { if (this.d === d) this.d = null; const t = $('.toasts', d); if (t) document.body.append(t); d.remove(); if (o.tutup) o.tutup(); if (Router.tunda) Router.segarkanDiam(); });
    d.addEventListener('mousedown', e => { if (e.target === d && !o.form) d.close(); }); document.body.append(d); d.showModal(); if (o.siap) o.siap(d); return d;
  },
  tutup() { if (this.d && this.d.open) this.d.close(); }
};
const Tanya = (judul, isi, ya, bahaya) => new Promise(ok => { let j = false; AKSI.jawabYa = () => { j = true; Modal.tutup(); }; Modal.buka({ judul, isi: isi instanceof Html ? isi : H`<p>${isi}</p>`, kaki: H`<button class="tbl g" data-klik="tutup">Batal</button><button class="tbl ${bahaya ? 'r' : ''}" data-klik="jawabYa">${ya || 'Lanjutkan'}</button>`, tutup: () => ok(j) }); });

/* ================= TAMPILAN TERANG / GELAP: bawaan terang, pilihan disimpan di perangkat; dipasang sejak awal oleh naskah kecil di index.html ================= */
const temaGelap = () => document.documentElement.dataset.tema === 'gelap';
const pasangTema = g => { if (g) document.documentElement.dataset.tema = 'gelap'; else delete document.documentElement.dataset.tema; const m = $('meta[name=theme-color]'); if (m) m.content = g ? '#17564D' : '#1C6F62'; };
const DuaIkon = u => H`${ikon('moon', 'bl ' + (u || ''))}${ikon('sun', 'mt ' + (u || ''))}`;
const TombolTema = k => H`<button type="button" class="tik tema ${k || ''}" data-klik="gantiTema" aria-label="Ganti tampilan terang atau gelap" title="Terang / gelap">${DuaIkon('s')}</button>`;
const BarisTema = () => H`<button type="button" class="klr tema" data-klik="gantiTema">${DuaIkon()}<span class="tgl1">Tampilan gelap</span><span class="tgl2">Tampilan terang</span></button>`;

/* ================= PIN KEAMANAN ================= */
const BEBAS_KUNCI = /^(auth\.(bukaPin|lupaPin)$|publik\.|cs\.)/;
const IsianPin = o => H`<div class="isian" data-n="${o.n}"><label for="pin_${o.n}">${o.l}</label><input id="pin_${o.n}" class="pin6" name="${o.n}" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="off" spellcheck="false" data-ketik="ketikPin" ${o.otomatis ? mentah('data-otomatis') : ''} required>${o.k && H`<small>${o.k}</small>`}<span class="er" role="alert"></span></div>`;
const Kunci = {
  on: false, d: null, tunggu: [], janji: null,
  /* layar ditutup penuh dan token sesi dibuang dari browser; formulir yang belum disimpan tetap ada di bawahnya */
  pasang() {
    const m = Sesi.me; if (this.on || !m || !m.pin || !Sesi.tiket) return; if (this.janji) this.jawab(false); this.on = true; Sesi.tutupTab(m);
    this.buka(true, H`<form data-kirim="bukaKunci" novalidate><span class="bulat b">${ikon('lock', 'l')}</span><div><h2>Halo, ${m.nama.split(' ')[0]}</h2><p class="k2">Aplikasi terkunci. Masukkan PIN untuk melanjutkan.</p></div>${IsianPin({ n: 'pin', l: 'PIN keamanan', otomatis: 1 })}<button class="tbl besar penuh">Buka</button><div class="baris antara kecil"><button type="button" class="taut" data-klik="lupaPin">Lupa PIN?</button><button type="button" class="taut" data-klik="akunLain">Keluar</button></div></form>`);
  },
  buka(penuh, isi) {
    const d = document.createElement('dialog'); d.className = 'knc' + (penuh ? ' penuh' : ''); d.setAttribute('aria-label', penuh ? 'Aplikasi terkunci' : 'Konfirmasi PIN'); d.innerHTML = String(isi); this.d = d;
    d.addEventListener('cancel', e => { if (penuh) e.preventDefault(); });
    d.addEventListener('close', () => { if (this.d !== d) return; if (this.on && penuh) return d.showModal(); this.jawab(false); });      // tombol Esc tidak bisa melewati kunci
    document.body.append(d); d.showModal(); const i = $('.pin6', d); if (i) i.focus();
  },
  tutup() { const d = this.d; this.d = null; if (!d) return; const t = $('.toasts', d); if (t) document.body.append(t); if (d.open) d.close(); d.remove(); },
  sampaiBuka() { return new Promise((ok, gagal) => this.tunggu.push([ok, gagal])); },
  lepas(berhasil) { if (!this.on && !this.d) return; this.on = false; this.tutup(); if (this.janji) this.jawab(berhasil); this.tunggu.splice(0).forEach(x => berhasil ? x[0]() : x[1](new ApiError('AUTH_REQUIRED', 'Sesi berakhir. Silakan masuk lagi.'))); },
  /* tindakan penting: PIN ditanyakan di atas layar yang sedang dibuka */
  minta() {
    if (this.janji) return this.janji.p; if (!Sesi.tiket) return Promise.resolve(false); const j = {}; j.p = new Promise(ok => { j.ok = ok; }); this.janji = j;
    this.buka(false, H`<form data-kirim="buktiPin" novalidate><span class="bulat">${ikon('shield-check')}</span><div><h3>Masukkan PIN</h3><p class="k2 kecil">Tindakan ini penting, jadi perlu dipastikan memang Anda.</p></div>${IsianPin({ n: 'pin', l: 'PIN keamanan', otomatis: 1 })}<div class="baris antara"><button type="button" class="taut kecil" data-klik="lupaPin">Lupa PIN?</button><span class="baris"><button type="button" class="tbl g" data-klik="batalPin">Batal</button><button class="tbl">Lanjutkan</button></span></div></form>`); return j.p;
  },
  jawab(ya) { const j = this.janji; this.janji = null; this.tutup(); if (j) j.ok(ya); },
  async kirim(f, v) {
    if (!/^\d{6}$/.test(v.pin)) throw new ApiError('VALIDATION', '', { pin: 'PIN terdiri dari 6 angka.' });
    try { return await T('auth.bukaPin', { tiket: Sesi.tiket.t, pin: v.pin }, { dampak: /^x/, diam: true }); }
    catch (e) { f.pin.value = ''; if (e.code === 'TIKET') { Sesi.tiketMati(); Sesi.berakhir(); } throw e; }
  },
  /* terkunci sendiri setelah lama diam; tidak saat menonton video atau mengerjakan kuis, selama halamannya masih terlihat */
  cekDiam(kembali) { const m = Sesi.me, k = Router.kini && Router.kini.kunci; if (!m || !m.pin || this.on) return; const mt = m.pin.menit; if (mt && Date.now() - gerak > mt * 6e4 && (kembali || document.hidden || !DIAM_BOLEH.test(k))) this.pasang(); else simpanan.taruh('kk_gerak', gerak, sessionStorage); }
};
const DIAM_BOLEH = /^m\/(belajar|kuis|asesmen)$/;

/* ================= TABEL: cari, saring, urut, halaman, ekspor (semua di browser, tanpa menunggu server) ================= */
const TBL = {}; const TBL_BERSIH = () => Object.keys(TBL).forEach(k => delete TBL[k]);
function Tabel(id, o) {
  const c = Router.kini, st = c.st.tb || (c.st.tb = {}), s = st[id] || (st[id] = { hal: 1, cari: '', f: {}, urut: o.urut || null }); TBL[id] = { o, s };
  (o.saring || []).forEach(x => { if (s.f[x.n] === undefined) s.f[x.n] = x.v || ''; });
  const alat = o.cari || o.saring || o.ekspor;
  return H`<section class="kartu" data-tb="${id}">${(o.judul || alat) && H`<div class="kpl">${o.judul && H`<div class="baris antara"><div><h3>${o.judul}</h3>${o.teks && H`<p class="k2 kecil">${o.teks}</p>`}</div>${o.aksi}</div>`}${o.chip && Chips(o.chip.opsi, s.f[o.chip.n] || '', 'tbChip')}${alat && H`<div class="saringan">${o.cari && H`<label class="cari">${ikon('search')}<input class="masuk" type="search" data-tbcari value="${s.cari}" placeholder="${o.contohCari || 'Cari…'}" aria-label="Cari di tabel"></label>`}${(o.saring || []).map(x => x.t === 'tgl' ? H`<label class="tgf"><span>${x.l}</span><input class="masuk" type="date" data-tbf="${x.n}" value="${s.f[x.n]}"></label>` : H`<select class="masuk" data-tbf="${x.n}" aria-label="${x.l}"><option value="">${x.l}</option>${x.opsi.map(y => { const [a, b] = Array.isArray(y) ? y : [y, y]; return H`<option value="${a}" ${a === s.f[x.n] ? mentah('selected') : ''}>${b}</option>`; })}</select>`)}${o.ekspor && H`<button class="tbl g" data-klik="tbEkspor" data-v="xlsx">${ikon('sheet', 's')} Excel</button><button class="tbl g" data-klik="tbEkspor" data-v="pdf">${ikon('file-down', 's')} PDF</button>`}</div>`}</div>`}<div class="tbi">${isiTabel(id)}</div></section>`;
}
function barisTersaring(id) {
  const { o, s } = TBL[id], q = s.cari.trim().toLowerCase(); let r = o.baris;
  if (q) r = r.filter(x => String(o.cari(x)).toLowerCase().includes(q));
  (o.saring || []).concat(o.chip || []).forEach(x => { const v = s.f[x.n]; if (v) r = r.filter(y => x.cocok ? x.cocok(y, v) : String(y[x.n]) === v); });
  if (s.urut) { const k = o.kolom[s.urut[0]], a = s.urut[1]; r = r.slice().sort((x, y) => { const m = k.v(x), n = k.v(y); return (typeof m === 'number' && typeof n === 'number' ? m - n : String(m || '').localeCompare(String(n || ''), 'id')) * a; }); }
  return r;
}
function isiTabel(id) {
  const { o, s } = TBL[id], r = barisTersaring(id), per = o.per || 10, n = Math.max(1, Math.ceil(r.length / per)); s.hal = Math.min(Math.max(1, s.hal), n); const p = r.slice((s.hal - 1) * per, s.hal * per);
  return H`${o.ringkas && H`<div class="kpl" style="padding-top:0">${o.ringkas(r)}</div>`}${!r.length ? (o.baris.length ? Kosong('search-x', 'Tidak ada yang cocok', 'Ubah kata kunci atau saringan.') : o.kosong || Kosong('inbox', 'Belum ada data')) : H`<table class="tb"><thead><tr>${o.kolom.map((k, i) => H`<th class="${k.kls || ''}" ${s.urut && s.urut[0] === i ? mentah('aria-sort="' + (s.urut[1] > 0 ? 'ascending' : 'descending') + '"') : ''}>${k.v && k.k ? H`<button data-klik="tbUrut" data-v="${i}">${k.k}${s.urut && s.urut[0] === i ? ikon(s.urut[1] > 0 ? 'arrow-up' : 'arrow-down', 's') : ''}</button>` : k.k}</th>`)}</tr></thead><tbody>${p.map(x => H`<tr ${o.klik ? mentah('data-klik="' + o.klik + '" data-id="' + esc(x.id || x.grup) + '"') : ''} class="${o.aktif && o.aktif(x) ? 'on' : ''}">${o.kolom.map((k, i) => H`<td data-l="${k.k}" class="${(k.kls || '') + (i === 0 ? ' u' : '')}">${k.r ? k.r(x) : k.v(x)}</td>`)}</tr>`)}</tbody></table><div class="kaki-tb"><span class="k2">Menampilkan ${(s.hal - 1) * per + 1}–${(s.hal - 1) * per + p.length} dari ${r.length}</span>${Halaman(s.hal, n, 'tbHal')}</div>`}`;
}
const tbDari = el => el.closest('[data-tb]').dataset.tb, tbLukis = id => { const w = $('[data-tb="' + id + '"] .tbi'); if (w) w.innerHTML = String(isiTabel(id)); };

/* ================= AKSI GLOBAL & PENDENGAR ================= */
const AKSI = {
  gantiTema: () => { const g = !temaGelap(); try { localStorage.setItem('kk_tema', g ? 'gelap' : 'terang'); } catch (e) { } pasangTema(g); },
  ketikPin: i => { const v = i.value.replace(/\D/g, '').slice(0, 6); if (v !== i.value) i.value = v; if (v.length === 6 && i.dataset.otomatis !== undefined) i.form.requestSubmit(); },
  bukaKunci: async (f, c, v) => { const d = await Kunci.kirim(f, v); gerak = Date.now(); Sesi.mulai(d); Kunci.lepas(true); Data.simpan(); segarkanBoot(true); },
  buktiPin: async (f, c, v) => { const d = await Kunci.kirim(f, v); Sesi.mulai(d); Kunci.jawab(true); },
  batalPin: () => Kunci.jawab(false), kunciSekarang: () => { Kerangka.laci(false); Kunci.pasang(); },
  lupaPin: async () => { const d = await T('auth.lupaPin', { tiket: Sesi.tiket.t }, { dampak: /^x/ }); toast(d.terkirim ? 'Tautan hapus PIN dikirim ke ' + d.email + '. Berlaku 30 menit, periksa juga folder spam.' : 'Akun ini tidak memakai PIN lagi. Silakan masuk.', 'ok'); },
  akunLain: () => { const m = Sesi.me; Sesi.buangTiket(); if (m) { Sesi.bersihkan(); Kunci.lepas(false); location.hash = '#/'; toast('Anda sudah keluar.'); } if (Router.urai(location.hash).kunci === 'masuk') Router.tampil(); },
  cobaLagi: () => Router.tampil(), tutup: () => Modal.tutup(), keluar: async () => { if (await Tanya('Keluar dari akun?', 'Anda bisa masuk lagi kapan saja.', 'Keluar')) Sesi.keluar(); },
  lonceng: () => { const d = isiLonceng(); Modal.buka({ judul: 'Pemberitahuan', isi: d.length ? H`<ul class="lcg">${d.map(x => H`<li><a href="#/${x[1]}"><span class="bulat">${ikon(x[2])}</span><span class="isi1"><b class="angka">${x[0]}</b> ${x[3]}</span>${ikon('chevron-right', 's')}</a></li>`)}</ul>` : Kosong('bell', 'Belum ada yang baru', 'Hal yang perlu Anda periksa akan muncul di sini.') }); },
  menu: () => Kerangka.laci(true), tutupMenu: () => Kerangka.laci(false), naik: () => scrollTo({ top: 0, behavior: 'smooth' }),
  salin: async b => { try { await navigator.clipboard.writeText(b.dataset.v); toast('Tersalin.', 'ok'); } catch (e) { const i = document.createElement('textarea'); i.value = b.dataset.v; b.after(i); i.select(); document.execCommand('copy'); i.remove(); toast('Tersalin.', 'ok'); } },
  kirimVerifikasi: async () => { const d = await T('auth.kirimVerifikasi', {}, { dampak: /^auth/ }); Modal.tutup(); toast(d.sudah ? 'Email Anda sudah terverifikasi.' : 'Tautan dikirim ke ' + Sesi.me.email + '.', 'ok'); if (d.sudah) segarkanBoot(true); },
  tab: (b, c) => { c.st.tab = b.dataset.v; if (c.q.t) { const h = location.hash.replace(/([?&]t=)[^&]*/, '$1' + encodeURIComponent(c.q.t = b.dataset.v)); history.replaceState(history.state, '', h); } Router.gambarUlang(); },
  segarkan: async b => { sibuk(b, true); try { await Promise.all(Router.muatKini().map(x => Data.ambil(x[0], x[1], { paksa: true }))); Router.gambarUlang(); toast('Data sudah terbaru.', 'ok'); } finally { sibuk(b, false); } },
  tbHal: b => { const id = tbDari(b); TBL[id].s.hal = +b.dataset.v; tbLukis(id); }, tbUrut: b => { const id = tbDari(b), s = TBL[id].s, i = +b.dataset.v; s.urut = [i, s.urut && s.urut[0] === i ? -s.urut[1] : 1]; tbLukis(id); },
  tbChip: b => { const id = tbDari(b), { o, s } = TBL[id]; s.f[o.chip.n] = b.dataset.v; s.hal = 1; $$('.chip', b.parentNode).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); tbLukis(id); },
  tbEkspor: async b => { const id = tbDari(b), { o } = TBL[id], r = barisTersaring(id); if (!r.length) return toast('Tidak ada data untuk diunduh.', 'er'); await muatNaskah('js/ekspor.js'); const kol = (o.kolomEkspor || o.kolom).filter(k => k.v && k.k); await (b.dataset.v === 'pdf' ? eksporPdf : eksporXlsx)(o.ekspor, kol.map(k => k.k), r.map(x => kol.map(k => k.v(x))), kol.map(k => k.uang)); }
};
/* dokumen bersama murid & admin: bukti bayar, kwitansi, sertifikat */
AKSI.bukti = async b => { const d = await T('bayar.bukti', { grup: b.dataset.v }); if (d.kosong) return toast('Pembayaran ini tanpa bukti unggahan.'); const u = keUrl(d); Modal.buka({ judul: 'Bukti pembayaran', lebar: 1, isi: d.tipe === 'application/pdf' ? H`<iframe src="${u}" title="Bukti pembayaran" style="width:100%;height:65vh;border:0"></iframe>` : H`<img src="${u}" alt="Bukti pembayaran" style="margin:auto;border-radius:8px">`, kaki: H`<a class="tbl g" href="${u}" download="bukti">${ikon('download', 's')} Simpan</a>` }); };
AKSI.kwitansi = async b => { const [d] = await Promise.all([T('bayar.kwitansi', { grup: b.dataset.v }), muatPdf()]); kwitansiPdf(d); };
AKSI.sertifikat = async b => { const [d] = await Promise.all([T('murid.sertifikat', { id: b.dataset.v }), muatPdf()]); sertifikatPdf(d); };
AKSI.unduhMateri = async b => { const d = await T('belajar.unduh', b.dataset.e ? { episode_id: b.dataset.e } : { produk_id: b.dataset.p }); if (d.url) { Modal.buka({ judul: 'Berkas siap', isi: H`<p>Berkas ini besar, jadi dibuka lewat Google Drive memakai email ${Sesi.me.email}.</p>`, kaki: H`<a class="tbl" href="${amanUrl(d.url)}" target="_blank" rel="noopener">Buka berkas</a>` }); return; } const a = document.createElement('a'); a.href = keUrl(d); a.download = d.nama || 'berkas'; a.click(); toast('Berkas diunduh.', 'ok'); };
const keUrl = d => { const x = atob(d.b64), a = new Uint8Array(x.length); for (let i = 0; i < x.length; i++) a[i] = x.charCodeAt(i); const u = URL.createObjectURL(new Blob([a], { type: d.tipe })); setTimeout(() => URL.revokeObjectURL(u), 6e5); return u; };
const muatPdf = () => Promise.all(['js/ekspor.js', 'js/vendor/jspdf.umd.min.js', 'js/vendor/qrcode.js'].map(muatNaskah));
async function jalankan(nama, el, e) { const c = Router.kini, f = (c && c.h.aksi && c.h.aksi[nama]) || AKSI[nama]; if (!f) return console.warn('Aksi tidak ada: ' + nama); try { await f(el, c, e); } catch (x) { tampilGalat(x); } }
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-klik]'); if (b && !(b.tagName === 'TR' && e.target.closest('a,button,input,label'))) { if (b.type !== 'checkbox') e.preventDefault(); if (b.classList.contains('sibuk')) return; const p = jalankan(b.dataset.klik, b, e); if (b.classList.contains('tbl')) { const t = setTimeout(() => sibuk(b, true), 60); await p; clearTimeout(t); sibuk(b, false); } return; }
  const a = e.target.closest('a[href^="#/"]'); if (a) { Kerangka.laci(false); if (a.getAttribute('href') === location.hash) { e.preventDefault(); Router.tampil(); } }
});
document.addEventListener('submit', async e => { const f = e.target.closest('[data-kirim]'); if (!f) return; e.preventDefault(); if (f.dataset.jalan) return; galatForm(f); const b = $('[type=submit],.tbl:not([type=button]):not([data-klik])', f), c = Router.kini, fn = (c && c.h.aksi && c.h.aksi[f.dataset.kirim]) || AKSI[f.dataset.kirim]; f.dataset.jalan = 1; sibuk(b, true); try { await fn(f, c, nilaiForm(f)); } catch (x) { galatForm(f, x); } finally { delete f.dataset.jalan; sibuk(b, false); } });
document.addEventListener('input', e => { const t = e.target; if (t.closest('#isi form[data-kirim]')) Router.kotor = true;      // formulir yang sedang diisi tidak pernah ditimpa data latar
  if (t.matches('[data-tbcari]')) { const id = tbDari(t); TBL[id].s.cari = t.value; TBL[id].s.hal = 1; tbLukis(id); } else if (t.dataset.ketik) jalankan(t.dataset.ketik, t, e); const s = t.closest('.isian.salah'); if (s) { s.classList.remove('salah'); $('.er', s).textContent = ''; } });
document.addEventListener('change', e => { const t = e.target; if (t.matches('[data-tbf]')) { const id = tbDari(t); TBL[id].s.f[t.dataset.tbf] = t.value; TBL[id].s.hal = 1; tbLukis(id); } else if (t.dataset.ubah) jalankan(t.dataset.ubah, t, e); else if (t.type === 'file' && t.closest('[data-unggah]') && t.files[0]) pilihBerkas(t.closest('[data-unggah]'), t.files[0]); });
['dragover', 'dragleave', 'drop'].forEach(n => document.addEventListener(n, e => { const l = e.target.closest && e.target.closest('[data-unggah]'); if (!l) return; e.preventDefault(); l.classList.toggle('on', n === 'dragover'); if (n === 'drop' && e.dataTransfer.files[0]) pilihBerkas(l, e.dataTransfer.files[0]); }));
document.addEventListener('focusout', () => { if (Router.tunda) setTimeout(() => Router.segarkanDiam(), 200); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') Kerangka.laci(false); if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.jatuh')) { e.preventDefault(); $('input', e.target).click(); } });
/* keterangan grafik saat disentuh / disorot */
const tipEl = () => $('.tip') || (() => { const t = document.createElement('div'); t.className = 'tip'; t.hidden = true; document.body.append(t); return t; })();
['mouseover', 'focusin', 'click'].forEach(n => document.addEventListener(n, e => { const x = e.target.closest && e.target.closest('[data-tip]'), t = tipEl(); if (!x) { t.hidden = true; return; } const r = x.getBoundingClientRect(); t.textContent = x.dataset.tip; t.hidden = false; const w = t.offsetWidth / 2 + 8; t.style.left = Math.min(innerWidth - w, Math.max(w, r.left + r.width / 2)) + 'px'; t.style.top = Math.max(40, r.top - 6) + 'px'; }));

/* ================= KERANGKA: navbar publik, sidebar, navigasi bawah ================= */
/* Logo bawaan: lambang PD (gambar/logo-terang.webp dan logo-gelap.webp, dipilih CSS sesuai latar) dan tulisannya. Logo yang diunggah di Pengaturan tetap didahulukan. */
const LOGO_KATA = '<svg class="kt" viewBox="0 0 676 194" role="img" aria-label="Pak Dhoif Digital" fill-rule="evenodd"><path d="M504.8 6.5C476.8 9.2 460 34 466.8 62.8C476.9 105.7 537.3 105.4 547.5 62.5C554.6 32.8 532.5 3.9 504.8 6.5M112.4 7C105.9 8.4 103.7 11.4 103.3 19.5C102.9 27.2 102.5 28.7 95.2 48C83.7 78.3 83.1 79.6 78.3 82.4C66.3 89.4 79.7 97 98.2 93.6C105.4 92.3 107.2 86.9 101.7 83C97.8 80.2 98 75.6 102.1 73.4C104.2 72.3 123.4 72.6 125.6 73.8C129.3 75.7 129.3 80.8 125.5 83.2C121.7 85.6 121.7 90.1 125.5 92.2C129 94.2 148.1 95 156.4 93.5C164.5 92 166.8 85.9 160.7 81.9C156.9 79.4 156.8 79 148.9 59.5C131.1 14.9 128.6 10.1 121.4 7.6C119.3 6.8 114.7 6.5 112.4 7M654.8 7.4C653.5 7.6 642 7.8 628.3 7.8C604.2 7.8 604.2 7.8 602.2 8.8C597.5 11.2 597.3 15.6 601.8 19.3C606.2 22.8 606.3 23.2 606.3 50C606.3 77.9 606.2 78.7 601.7 82.1C596.7 85.7 597.7 91.4 603.5 93C610.8 94.9 632 94.4 636.4 92.2C641.3 89.7 641.3 85.2 636.4 82.5C631.9 80 631.1 78.3 630.6 69.8C630 58.3 630.7 56.3 635.7 56.3C639.7 56.3 641.7 58.2 643.3 63.4C645 68.7 647.4 69.8 650.7 66.7C654.6 63.1 654.9 38.8 651.1 35.3C647.9 32.3 645.3 33.3 643.5 38.1C641.8 42.6 640.2 43.8 635.9 43.8C630.8 43.8 630.2 42.7 630.4 33.2C630.7 22 631.5 21 640 21C649.7 21 652.1 22.2 659.1 30.5C665.7 38.2 671.6 29.8 668.2 17.6C665.7 8.3 663 6.3 654.8 7.4M42.5 7.7C40.5 7.8 33.1 8 26 8.2C11.7 8.4 10.8 8.5 9 10.5C6.6 13.3 7.3 16.9 10.8 19.2C15.8 22.5 15.5 20.3 15.5 50.8C15.5 81.7 16 78.4 10.2 83.5C2.3 90.5 18.1 96.3 37.8 93.7C47.8 92.3 50.6 87.3 44 82.3C40.1 79.4 39.8 78.7 39.8 70.8C39.8 62.4 38.9 63.2 48.6 63C73 62.3 86.4 45.5 79.1 24.7C74.5 11.8 62.8 6.4 42.5 7.7M178.7 7.6C171.9 8.3 168.6 10 167.7 13.3C167 15.8 167.5 17.2 170.5 20.3C174.4 24.5 174.6 25.9 174.6 50.8C174.6 77.1 174.5 78.4 170.2 82.5C161.6 90.7 176.4 96.7 197.3 93.5C206.3 92.2 208.6 87.6 203.1 81.9C199.1 77.8 197.8 70.3 200.1 65.6C202.7 60.6 205.7 63.3 216.7 80.7C225.4 94.5 223.2 93.1 237.6 93.3C250.5 93.4 252 93.2 253.9 91.6C257.7 88.3 256.3 83.1 251.1 80.4C247.9 78.7 245.8 76.3 233.8 60.2C217.9 38.7 218.3 40.1 226 31.3C232.6 23.6 235.1 21.7 240.4 20.8C245.7 19.9 247.4 18.5 247.6 14.9C247.9 9.3 244.9 7.7 233.2 7.4C215.4 7 210.5 9.8 213.8 18.4C215.3 22.3 215 23.1 209.8 30.3C201 42.5 198.8 42.8 198.8 31.7C198.9 24.3 199.2 23.2 202.8 19.4C210.6 11 199.2 5.4 178.7 7.6M303.2 7.7C291.1 7.9 290.1 8 288 9.4C284.8 11.5 284.9 16.4 288.3 18.7C293.5 22.3 293.1 19.9 293.3 48.3C293.4 78.5 293.3 79 289.6 81.5C282.5 86.2 284.2 92.6 292.7 93.3C299.3 93.9 335.9 93.5 338.7 92.9C379.6 83.4 381.6 19.9 341.3 9.2C334.4 7.3 330.4 7.2 303.2 7.7M383.6 7.9C374.8 9.2 372.1 14.9 377.9 20C382.3 23.8 382.4 24.6 382.3 53.9C382.1 79.2 382.3 77.8 377.9 82.1C370 89.6 376.1 94 394.5 94.1C412.3 94.1 418.3 89.3 410.4 81.5C407.1 78.4 406.9 77.5 406.8 68C406.6 56.3 406.3 56.5 417.3 56.4C429.4 56.2 429.1 55.9 428.9 67.5C428.7 77.5 428.6 78.1 425.3 81.5C417.5 89.7 423.1 94.1 441.3 94.1C459.1 94.1 465.7 89.1 457.4 81.7C453.5 78.4 453.3 77.1 453.4 54.3C453.4 25.1 453.5 24 457.5 20.1C466.7 11.1 454 4.8 432.4 7.7C422.3 9.1 419.4 14.3 425.5 20.2C429.6 24.2 431.1 39.2 427.6 41.8C425.8 43.1 412.1 43.4 409.2 42.2C404.6 40.3 405.6 25.2 410.7 19.8C419.3 10.7 405.2 4.5 383.6 7.9M563.5 7.8C553.4 9.1 550.5 14.1 556.6 20C561 24.2 561 24.5 561.1 50.3C561.1 76.9 561 78.1 557.1 81.8C549 89.5 554.9 94 573 94C591.3 94 598.3 89 589.9 81.9C585.8 78.4 585.7 77.5 585.7 50.8C585.7 23.8 585.8 22.9 589.8 19.4C599.4 11.2 585.6 5 563.5 7.8M41.8 21.1C39.5 22.2 39.5 22.2 39.4 34.8C39.3 49 39.5 49.6 44.5 49.9C53.1 50.5 58.3 40.9 55.5 29.8C53.7 22.9 47.1 18.7 41.8 21.1M319.9 21.6C317.9 22.9 318 21.8 318.1 50.4C318.2 81.7 317.9 80.5 324.7 80.9C340 81.9 348.2 59.2 341 35.8C337.7 25.3 326.2 17.5 319.9 21.6M500.2 23.5C484.2 28.6 494.2 78.7 511.2 78.7C519.7 78.7 523.8 68.6 521.5 53C518.5 33.1 509.5 20.6 500.2 23.5M112.1 40.1C111.1 41.2 111 41.5 108.4 48.9C104.6 59.6 104.4 59.1 112.6 59.3C123 59.5 123.3 59.3 120.3 51.8C115.8 40.5 114 38 112.1 40.1"/><path class="dg" d="M146.5 126C118.3 130.6 112.3 170 137.9 182.8C152.5 190.1 171.4 184 175.5 170.7C176.9 166.2 177.2 165.8 179 164.6C189.1 158.4 167.4 150.8 155.8 156.5C151.8 158.5 151.8 163.6 155.9 164.5C160 165.5 160.5 165.9 160.3 169C159.7 177.5 148.6 175.3 143.9 165.7C133.4 144.4 148.7 125.7 162.8 142.6C166.2 146.6 166.8 147.1 169.1 147.3C174.9 147.7 177.6 139.7 174 132.2C171.8 127.3 169.9 126.4 165.3 127.7C164 128.1 163.4 128.1 162.3 127.7C157 126.2 156 126 152.2 125.8C150 125.8 147.4 125.8 146.5 126M240.1 126.4C235.2 128.8 231.4 140.5 234 144.9C236.3 148.6 240.4 147.3 244.2 141.5C250.7 131.8 252.4 137 251.4 164.2C251.1 174 250.9 174.4 247.7 176.7C239.1 182.5 256.2 188.3 270.8 184.6C276.8 183 277.7 179.4 272.9 176.2C269.7 174.1 269.8 175.1 269.7 156.8C269.6 139.7 269.7 139.2 270.7 138.1C272.4 136.2 274.3 137.2 277.1 141.7C284.5 153.9 292.8 143.5 285.9 130.6C283.9 126.7 281.2 125.3 277.4 126C273.6 126.7 249.2 126.9 245.6 126.2C242 125.5 241.8 125.5 240.1 126.4M320 126.2C316.5 127.3 314.7 129.9 314.7 134C314.6 139.5 313.7 142.4 306.4 160C300.2 175 300.4 174.7 296.7 177.1C292.4 179.9 292.7 183.3 297.4 184.7C299.7 185.4 310 185.3 312.2 184.6C316.1 183.2 316.8 179.9 313.6 177.9C310 175.4 311.1 171.4 315.5 170.8C328.8 169.2 336.1 172.6 330.4 177.8C324.3 183.5 335.3 187.2 351.9 185C358.5 184.1 360.5 179.3 355.3 176.7C353.1 175.5 352.4 174.4 349.7 167.6C334.6 129.8 329.7 123 320 126.2M23.5 126.3C8.7 126.5 6.6 127.2 7.5 131.4C7.7 132.3 8.1 132.8 10.9 135.2C13 137 13 137 12.9 155.8C12.8 175 12.9 174.5 9.5 177.1C6.3 179.5 6.2 182.5 9.4 184.2C11.2 185.2 41 185.3 46 184.4C74.6 178.9 75.6 133.6 47.2 127.2C42.8 126.2 39.1 126.1 23.5 126.3M89.7 126.3C80.8 127.2 77.9 130.8 82.8 134.8C86.1 137.5 86.7 143 86.1 163.1C85.7 174.2 85.7 174.2 82.9 177.3C78.1 182.5 82.2 185.3 94.5 185.3C108 185.3 112.2 182.4 106.9 176.7C103.7 173.3 103.8 174.3 103.8 155.5C103.8 136.7 103.7 137.7 106.9 134.6C112.9 128.5 105.4 124.9 89.7 126.3M203.2 126.3C193.7 127 190.8 130.6 196.3 135.3C199 137.6 199 137.5 199 155.8C199 174.5 199 174.6 195.9 177.1C189.8 182.1 195.9 185.7 209.5 185.3C221.4 184.8 224.8 181.9 219.7 176.5C216.7 173.4 216.8 174.3 216.8 155.2C216.8 136.9 216.7 137.6 219.8 134.5C226 128.5 219.5 125.3 203.2 126.3M378.1 126.3C369.4 127.3 366.5 131.6 372.2 135.3C375.3 137.2 375.2 136.2 375.3 155.3C375.4 174.3 375.3 174.8 373.1 176.8C370.4 179.2 370 179.6 369.8 180.5C369.5 181.6 370.2 183.1 371.3 183.9C372.1 184.5 373.5 184.5 388.5 184.7C400 184.8 405.5 185 407.2 185.3C412.3 186.3 415.8 183 417.6 175.6C419.9 166.3 413.9 161 410.2 169C407.9 174.1 403.8 176.5 398.4 175.9C393.1 175.2 393.2 175.5 393.1 155.8C393 136.8 392.9 137.4 395.5 135.1C402.8 128.8 394.5 124.6 378.1 126.3M32.4 135.7C30.6 136.4 30.6 136.5 30.7 155.6C30.9 177 30.6 176.2 36.3 176.2C53.3 176.1 52.4 136.4 35.4 135.5C34.2 135.4 32.8 135.5 32.4 135.7M320.1 149.4C315.4 157.1 315.8 161.2 321.2 161.5C329 161.9 329.2 161.4 325.5 153.5C323 148.3 321.5 147.1 320.1 149.4"/></svg>';
const logo = () => { const s = situs(), n = s.NAMA_SITUS || NAMA; return s.LOGO ? H`<img src="${s.LOGO}" alt="${n}">` : H`<i class="lmb"></i>${n === NAMA ? mentah(LOGO_KATA) : n}`; };
const NAV = [['', 'Beranda'], ['layanan', 'Layanan'], ['alur', 'Alur Kerja'], ['portofolio', 'Portofolio'], ['katalog', 'Katalog'], ['blog', 'Blog'], ['panduan', 'Panduan'], ['kontak', 'Kontak']];
/* landing page ikut tampil di menu situs hanya bila dinyalakan di Studio Landing Page */
const adaBlog = () => { const b = Data.intip('publik.beranda', {}); return !b || b.blog !== undefined; };      // server sebelum 1.7.0 belum punya blog
const menuSitus = () => { const n = situs().LANDING_MENU, M = adaBlog() ? NAV : NAV.filter(x => x[0] !== 'blog'); return n ? [M[0], ['platform', n], ...M.slice(1)] : M; };
const Kerangka = {
  tata: null, cap: '',
  pasang(r) { this.versi = (Sesi.boot() || {}).versi;
    const app = $('#app'), me = Sesi.me, s = situs(), cap = [r.tata, me && me.id, me && me.nama, me && me.status, me && me.role, me && String(me.izin), me && [me.klien, me.tim].map(Boolean).join(), me && serverLama(1, 8), me && !!me.pin, s.NAMA_SITUS, s.LOGO, s.LANDING_MENU, adaBlog(), r.tata === 'm' && s.WA_ADMIN].join('|');
    if (this.cap !== cap) {
      this.cap = cap; const lama = $('#isi'), baru = document.createElement('div'); baru.innerHTML = String(r.tata === 'p' ? this.publik(me) : this.dalam(r.tata, me, s));
      if (lama && this.tata === r.tata) this.sisipkan(app, baru, lama);
      else { if (lama && this.tata === null && r.kunci === 'beranda') $('#isi', baru).replaceWith(lama); this.tata = r.tata; app.className = r.tata === 'p' ? '' : 'app'; app.replaceChildren(...baru.childNodes); }
    }
    const k = r.tata === 'p' ? (r.kunci === 'beranda' ? '' : r.kunci === 'produk' ? 'katalog' : r.kunci) : r.kunci; $$('[data-m]').forEach(a => { const on = a.dataset.m === k || (a.dataset.m === 'm/kelas' && /^m\/(belajar|kuis|asesmen|karya)$/.test(k)) || (a.dataset.m === 'm/proyek' && k === 'm/bantuan'); a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }); this.lencana(); if (typeof CS !== 'undefined') CS.pasang();
  },
  /* ganti menu & kepala TANPA memindahkan #isi: fokus, ketikan, dan klik yang sedang berlangsung tidak terputus */
  sisipkan(app, baru, isi) {
    const tetap = [...app.children].find(x => x.contains(isi)), n = [...baru.children], i = n.findIndex(x => x.id === 'isi' || $('#isi', x));
    [...app.children].forEach(x => { if (x !== tetap) x.remove(); }); tetap.before(...n.slice(0, i)); tetap.after(...n.slice(i + 1));
  },
  lencana() { $$('[data-bdg]').forEach(e => { const n = lencanaMenu(e.dataset.bdg); e.hidden = !n; e.textContent = n > 99 ? '99+' : n; }); $$('.lonceng i').forEach(e => { e.hidden = !isiLonceng().length; }); },
  laci(on) { const s = $('.sisi'), t = $('.tirai'); if (s) { s.classList.toggle('on', on); if (t) t.classList.toggle('on', on); } },
  publik(me) {
    const masuk = belumMember(me) ? H`<a class="tbl lebar" href="#/pendaftaran">${ikon('hourglass', 's')} Status Pendaftaran</a>` : me ? H`<a class="tbl lebar" href="#/${Sesi.rumah()}">${ikon('layout-dashboard', 's')} ${staf(me) ? 'Dashboard' : 'Ruang Belajar'}</a>` : H`<a class="tbl p lebar" style="border-color:transparent" href="#/masuk">Member Area</a><a class="tbl" href="#/daftar">Daftar</a>`;
    const akun = belumMember(me) ? ['pendaftaran', 'Status', 'hourglass'] : me ? [Sesi.rumah(), staf(me) ? 'Dashboard' : 'Belajar', staf(me) ? 'layout-dashboard' : 'graduation-cap'] : ['masuk', 'Member', 'log-in'], bawah = [['', 'Beranda', 'house'], ['katalog', 'Katalog', 'package'], ['portofolio', 'Portofolio', 'briefcase-business'], ['kontak', 'Kontak', 'message-circle'], akun];
    return H`${DEMO && H`<div class="pita-demo">Mode demo: semua data hanya contoh dan tersimpan di browser ini. <a href="#/masuk">Coba masuk</a></div>`}<header class="nav"><div class="wadah"><a class="logo" href="#/">${logo()}</a><nav aria-label="Menu utama">${menuSitus().map(n => H`<a data-m="${n[0]}" href="#/${n[0]}"><span>${n[1]}</span></a>`)}</nav><div class="aksi"><a class="tik bk lebar" href="#/katalog?cari=1" aria-label="Cari">${ikon('search', 's')}</a>${TombolTema('bk')}${masuk}${me ? H`<a class="ava sempit" href="#/${akun[0]}" aria-label="${akun[1]}">${inisial(me.nama)}</a>` : ''}<button class="tik sempit" data-klik="menu" aria-label="Buka menu">${ikon('menu')}</button></div></div></header>
    <div class="tirai" data-klik="tutupMenu"></div><aside class="sisi sempit" aria-label="Menu"><div class="baris antara" style="padding:0 6px 14px"><span class="logo">${logo()}</span><button class="tik" style="color:#fff" data-klik="tutupMenu" aria-label="Tutup menu">${ikon('x')}</button></div><nav>${menuSitus().map(n => H`<a data-m="${n[0]}" href="#/${n[0]}"><span>${n[1]}</span></a>`)}${me ? '' : H`<a href="#/masuk" data-m="masuk"><span>Member Area</span></a>`}</nav>${BarisTema()}</aside><main id="isi" tabindex="-1" style="outline:0"></main><footer class="kaki" id="kaki"></footer><nav class="navb sempit" aria-label="Menu bawah">${bawah.map(n => H`<a data-m="${n[0]}" href="#/${n[0]}">${ikon(n[2])}<span>${n[1]}</span></a>`)}</nav>`;
  },
  dalam(t, me, s) {
    const m = menuSaya(t), panel = t === 'a' ? NAMA_PERAN[me.role] : me.klien ? 'Portal Klien' : 'Portal Siswa', silang = me.role !== 'guru' ? '' : t === 'a' ? H`<a href="#/m/kelas">${ikon('book-open')}<span>Kelas yang Saya Ikuti</span></a>` : H`<a href="#/a/beranda">${ikon('layout-dashboard')}<span>Panel Guru</span></a>`, tautan = (x, b) => x.g ? H`<small>${x.g}</small>` : H`<a data-m="${x.r}" href="#/${x.r}">${ikon(x.i)}<span>${b && x.lb || x.l}</span>${x.b ? H`<span class="bdg" data-bdg="${x.b}" hidden></span>` : ''}</a>`, wa = waUrl(s.WA_ADMIN, 'Halo, saya ' + me.nama + '. Saya butuh bantuan: ');
    return H`<header class="atasan"><a class="saya" href="#/${t === 'a' ? 'a/pengaturan?t=akun' : 'm/profil'}" aria-label="Akun saya"><span class="ava">${inisial(me.nama)}</span></a><a class="merek isi1" href="#/">${s.LOGO ? logo() : H`<b class="potong">${s.NAMA_SITUS || NAMA}</b>`}<small>${panel}</small></a>${PilHp(me, t === 'a' ? 'a/pengaturan?t=akun' : 'm/profil')}${TombolTema()}<button class="tik lonceng" data-klik="lonceng" aria-label="Pemberitahuan">${ikon('bell')}<i hidden></i></button><button class="tik" data-klik="menu" aria-label="Buka menu">${ikon('menu')}</button></header><div class="tirai" data-klik="tutupMenu"></div>
    <aside class="sisi"><div class="aku"><span class="ava">${inisial(me.nama)}</span><div class="isi1"><b class="potong">${me.nama}</b><small>${panel}</small></div></div><nav aria-label="Menu utama">${m.map(x => tautan(x))}<small>Lainnya</small>${silang}<a href="#/">${ikon('globe')}<span>Lihat Situs</span></a></nav><div style="flex:1"></div>${t === 'm' && wa ? H`<div class="bantu"><b class="baris" style="color:#fff">${ikon('headset', 's')} Butuh Bantuan?</b><span>Tim kami siap membantu kendala belajar dan pembayaran.</span><a class="tbl k" target="_blank" rel="noopener" href="${wa}">Hubungi Admin</a></div>` : ''}${BarisTema()}${me.pin ? H`<button class="klr knci" data-klik="kunciSekarang">${ikon('lock')} Kunci</button>` : ''}<button class="klr" data-klik="keluar">${ikon('log-out')} Keluar</button></aside>
    <div class="badan">${DEMO && H`<div class="pita-demo">Mode demo: data contoh di browser ini.</div>`}<main id="isi" class="ruang" tabindex="-1" style="outline:0"></main></div><nav class="navb" aria-label="Menu bawah">${m.filter(x => x.bawah).sort((x, y) => x.bawah - y.bawah).map(x => tautan(x, 1))}</nav>`;
  }
};
/* medsos di bawah teks footer: empat yang pertama selalu tampil, sisanya hanya bila tautannya diisi */
const MEDSOS = [['YOUTUBE', 'youtube', 'YouTube', 1], ['TIKTOK', 'tiktok', 'TikTok', 1], ['FACEBOOK', 'facebook', 'Facebook', 1], ['INSTAGRAM', 'instagram', 'Instagram', 1], ['GITHUB', 'github', 'GitHub'], ['LINKEDIN', 'linkedin', 'LinkedIn']];
const Medsos = s => { const adm = Sesi.me && Sesi.me.role === 'admin'; return H`<div class="sos">${MEDSOS.filter(x => x[3] || s[x[0]]).map(x => s[x[0]] ? H`<a href="${amanUrl(s[x[0]])}" target="_blank" rel="noopener" aria-label="${x[2]}" title="${x[2]}">${ikon(x[1])}</a>` : adm ? H`<a class="ksg" href="#/a/pengaturan?t=kontak" aria-label="Isi tautan ${x[2]}" title="Isi tautan ${x[2]}">${ikon(x[1])}</a>` : H`<span class="ksg" role="img" aria-label="${x[2]}, segera hadir" title="${x[2]}">${ikon(x[1])}</span>`)}</div>`; };
function gambarKaki() {
  const k = $('#kaki'); if (!k) return; const s = situs(), d = Data.intip('publik.beranda', {}) || {}, p = d.produk || [], n = s.NAMA_SITUS || NAMA;
  k.innerHTML = String(H`<div class="wadah"><div class="kol"><div><div class="logo">${logo()}</div><p>${s.TENTANG}</p>${Medsos(s)}</div>
  <div><h4>Tautan</h4><ul>${menuSitus().map(x => H`<li><a href="#/${x[0]}">${x[1]}</a></li>`)}</ul></div><div><h4>Kelas & Produk</h4><ul>${p.slice(0, 5).map(x => H`<li><a href="#/produk/${x.id}">${x.judul}</a></li>`)}<li><a href="#/katalog">Lihat semua</a></li></ul></div><div><h4>Layanan</h4><ul>${(d.layanan || []).slice(0, 5).map(x => H`<li><a href="#/layanan">${x.judul}</a></li>`)}</ul></div><div><h4>Akun</h4><ul><li><a href="#/masuk">Member Area</a></li><li><a href="#/daftar">Daftar</a></li><li><a href="#/sertifikat">Cek sertifikat</a></li><li><a href="#/kwitansi">Cek kwitansi</a></li></ul></div></div><div class="tut"><span>© ${wib().slice(0, 4)} ${n}</span><button class="naik" data-klik="naik" aria-label="Kembali ke atas">${ikon('arrow-up')}</button></div></div>`);
}

/* ================= MULAI ================= */
async function segarkanBoot(paksa) {
  if (!Sesi.me) return; const lama = JSON.stringify(Sesi.me), tunggu = belumMember(Sesi.me), d = await Data.ambil('auth.boot', {}, { ttl: paksa ? 0 : 50000, latar: true, paksa }).catch(() => null);
  if (!d || !Sesi.me) return; Kerangka.lencana(); const k = Router.kini, beda = Kerangka.versi !== d.versi; if (k && k.berkas !== undefined && k.berkas !== berkasServer(d)) Router.gambarUlang(); if (JSON.stringify(d.me) === lama) { if (beda) Kerangka.pasang(Router.urai(location.hash)); return; } const kini = belumMember(d.me), l = Sesi.me, tugas = l.role === 'guru' && d.me.role === 'guru' && (String(l.ajar) !== String(d.me.ajar) || String(l.izin) !== String(d.me.izin));
  if (tugas) { Data.kosongkan(); Sesi.me = d.me; Sesi.taruh(); Data.ambil('auth.boot', {}).catch(() => { }); toast('Tugas Anda diperbarui oleh Super Admin.'); return Router.tampil(); }      // kelas atau izin guru berubah: menu dan data lama dibuang
  Sesi.me = d.me; Sesi.taruh(); if (kini && !tunggu) return Router.tampil(); Kerangka.pasang(Router.urai(location.hash));
  if (tunggu && !kini) resmiMember(); else if (tunggu) Router.segarkanDiam(); else if (paksa) Router.gambarUlang();
}
/* admin baru saja menyetujui: halaman pendaftaran langsung berpindah ke tujuan */
function resmiMember() {
  toast('Selamat! Pendaftaran Anda disetujui. Sekarang Anda resmi menjadi member.', 'ok'); NASKAH_TATA.m.forEach(u => muatNaskah(u).catch(() => { }));
  const r = Router.urai(location.hash); if (r.kunci === 'pendaftaran') location.hash = '#/' + (r.q.ke || Sesi.rumah()); else Router.gambarUlang();
}
let gerak = Date.now(); ['pointerdown', 'keydown', 'scroll'].forEach(n => addEventListener(n, () => { gerak = Date.now(); }, { passive: true }));
setInterval(() => { if (!document.hidden && Sesi.me && !DEMO && Date.now() - (segarkanBoot.t || 0) > (Date.now() - gerak < 12e4 ? 6e4 : 18e4)) { segarkanBoot.t = Date.now(); segarkanBoot(); } }, 2e4);
setInterval(() => Kunci.cekDiam(), 1e4);
document.addEventListener('visibilitychange', () => { if (!document.hidden) Kunci.cekDiam(true); else if (Router.kini && DIAM_BOLEH.test(Router.kini.kunci)) gerak = Date.now(); });
addEventListener('storage', e => {
  if (e.key === 'kk_tema') return pasangTema(e.newValue === 'gelap');
  if (e.key === 'kk_tiket' && Sesi.tiket && !Sesi.tiket.admin) { if (e.newValue) try { Sesi.tiket = JSON.parse(e.newValue) || Sesi.tiket; } catch (x) { } else setTimeout(() => { if (simpanan.ambil('kk_tiket')) return; Sesi.tiket = null; if (Sesi.me && Sesi.me.pin) { Sesi.bersihkan(); Kunci.lepas(false); Router.tampil(); } }, 60); return; }      // keluar di tab lain                                                         // tab lain milik murid yang sama: ikut keluar, atau ikut memakai token baru setelah ganti sandi
  if (e.key !== 'kk_sesi' || !Sesi.me || staf(Sesi.me)) return; if (!e.newValue) { Sesi.bersihkan(); return Router.tampil(); }
  try { const n = JSON.parse(e.newValue); if (n.me && n.me.id === Sesi.me.id && n.token) API.token = n.token; } catch (x) { }
});
addEventListener('hashchange', () => Router.tampil());
addEventListener('pagehide', () => { Data.simpanKini(); if (Sesi.me && Sesi.me.pin && !Kunci.on) simpanan.taruh('kk_gerak', gerak, sessionStorage); });                                   // F5 cepat atau tab ditutup: data terakhir tidak hilang
function mulai() {
  Sesi.muat(); Data.pulihkan(); API.hangatkan(); Router.tampil();
  const santai = window.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 2500 }) : f => setTimeout(f, 900);
  santai(async () => { if (Sesi.me) { await Promise.all((NASKAH_TATA[staf(Sesi.me) ? 'a' : 'm']).map(muatNaskah)).catch(() => { }); await segarkanBoot(); Router.siapkanMenu(); } else Data.siapkan([['publik.beranda', {}], ['publik.katalog', {}], ['publik.portofolio', {}]].concat(situs().LANDING_MENU ? [['publik.landing', {}]] : [])); });
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.KK_TANPA_SW) navigator.serviceWorker.register('sw.js').catch(() => { });
}
