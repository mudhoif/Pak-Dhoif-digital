/* inti.js — alat bantu, templat aman, API, cache data, sesi, router, komponen. Tidak ada pustaka luar. */
'use strict';
const VERSI = '1.4.1', CFG = window.KONFIG || {}, DEMO = !CFG.GAS_URL, NAMA = 'Pak Dhoif Digital';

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
const TULIS = /^(auth\.(?!boot)|publik\.(pesan|langganan)|toko\.(pesan$|batal)|bayar\.(kirimBukti|verifikasi|tunai)|tagihan\.(terbit|batal|ubah|ingatkan)|belajar\.progres|kuis\.(mulai|kirim|nilaiEsai)|absen\.masuk|admin\.(ingatkan|simpan|akses|sertifikat|tandai|verifikasi)|data\.(simpan|hapus|urut)|berkas\.|lms\.tandai|atur\.simpan|notif\.(kuras|tes|massal|hentikan|ulang)|crm\.(sinkron|simpan|hapus|catat|gabung|cekWa)|migrasi\.jalankan|sistem\.(contoh|segarkan)|ai\.(simpan|kunci|hapus|uji)|cs\.(tanya|tandai|hapus)|landing\.(simpan|salin)|testimoni\.(kirim|hapus|periksa))/;
const API = {
  token: '', tukar: null, jalan: 0, ms: 0, putus: false,
  async panggil(action, payload, o) {
    o = o || {}; const p = Object.assign({}, payload); if (o.sesudah && o.sesudah.length) p._sesudah = o.sesudah;
    if (!o.diam) this.bilah(1);
    try {
      const tk = this.token, res = await this.kirim({ action, token: tk || undefined, payload: p }, 0);
      if (res.tokenBaru && tk === this.token) Sesi.perbaruiToken(res.tokenBaru);
      if (res.ms != null) this.ms = res.ms; if (res.nq > 0) kuras();
      if (!res.ok) { const e = res.error || {}; if (e.code === 'AUTH_REQUIRED' && this.token) { if (action !== 'auth.gantiSandi' && !o.lagi && await this.tokenGanti(tk)) return this.panggil(action, payload, Object.assign({}, o, { lagi: 1 })); Sesi.berakhir(); } if (e.code === 'MENUNGGU' && !belumMember(Sesi.me)) segarkanBoot(true); throw new ApiError(e.code, e.message, e.fields); }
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
        const c = new AbortController(), t = setTimeout(() => c.abort(), req.action === 'berkas.unggah' || req.action === 'bayar.kirimBukti' ? 120000 : 45000);
        try { const r = await fetch(CFG.GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(req), redirect: 'follow', signal: c.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); res = JSON.parse(await r.text()); } finally { clearTimeout(t); }
      }
      this.putus = false;
      if (!res.ok && res.error && res.error.code === 'SERVER_BUSY' && coba < 2) { await jeda(700 * (coba + 1)); return this.kirim(req, coba + 1); }     // aman diulang: belum ada yang tertulis
      return res;
    } catch (e) {
      if (DEMO) throw e;
      if (ulang && coba < 2) { await jeda(600 * (coba + 1)); return this.kirim(req, coba + 1); }
      this.putus = true;                                                                                 // aksi TULIS tidak pernah diulang diam-diam
      throw new ApiError('JARINGAN', e.name === 'AbortError' ? 'Server tidak merespons. Periksa hasilnya dulu sebelum mencoba lagi.' : 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.');
    }
  },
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
    u.filter(k => k.indexOf('publik.') === 0).slice(0, 12).forEach(k => pub[k] = Data.c[k]); u.filter(k => k.indexOf('publik.') !== 0).slice(0, 30).forEach(k => prv[k] = Data.c[k]);
    simpanan.taruh('kk_pub', pub); if (Sesi.me) simpanan.taruh('kk_' + Sesi.me.id, prv, sessionStorage);      // data pribadi hanya di sessionStorage
    if (Sesi.me && Sesi.me.role === 'murid') { const a = {}; Object.keys(prv).filter(k => AWET.test(k)).forEach(k => a[k] = prv[k]); simpanan.taruh('kk_awet', { id: Sesi.me.id, d: a }); }
  },
  simpan: debounce(() => Data.simpanKini(), 900),
  pulihkan() { const w = Sesi.me && simpanan.ambil('kk_awet'); [simpanan.ambil('kk_pub'), w && w.id === Sesi.me.id && w.d, Sesi.me && simpanan.ambil('kk_' + Sesi.me.id, sessionStorage)].forEach(o => o && Object.keys(o).forEach(k => { this.c[k] = Object.assign(o[k], { basi: true }); })); },
  kosongkan() { Object.keys(this.c).concat(Object.keys(this.jalan)).forEach(k => { if (k.indexOf('publik.') !== 0) { delete this.c[k]; this.gugur(k); } }); simpanan.buang('kk_awet'); if (Sesi.me) simpanan.buang('kk_' + Sesi.me.id, sessionStorage); }
};

/* ================= SESI ================= */
/* sudah mendaftar tetapi belum disetujui admin: hanya bisa membuka halaman publik dan Status Pendaftaran */
const belumMember = m => !!m && m.role !== 'admin' && (m.status === 'Menunggu' || m.status === 'Ditolak');
const Sesi = {
  me: null,
  muat() { const s = simpanan.ambil('kk_sesi', sessionStorage) || simpanan.ambil('kk_sesi'); if (s && s.token) { API.token = s.token; this.me = s.me; } },
  taruh() { const s = { token: API.token, me: this.me }; simpanan.taruh('kk_sesi', s, this.me.role === 'admin' ? sessionStorage : localStorage); },
  perbaruiToken(t) { if (!this.me) return; API.token = t; this.taruh(); },
  mulai(d) { if (this.me && this.me.id !== d.me.id) Data.kosongkan(); API.token = d.token; this.me = d.me; this.taruh(); },
  bersihkan() { Data.kosongkan(); simpanan.buang('kk_sesi'); simpanan.buang('kk_sesi', sessionStorage); API.token = ''; this.me = null; Object.keys(ST).forEach(k => delete ST[k]); },
  keluar() { this.bersihkan(); location.hash = '#/'; toast('Anda sudah keluar.'); },
  berakhir() { if (!this.me) return; const dari = location.hash; this.bersihkan(); toast('Sesi berakhir. Silakan masuk lagi.', 'er'); if (/^#\/[ma]\//.test(dari)) location.hash = '#/masuk?ke=' + encodeURIComponent(dari.slice(2)); else Router.tampil(); },
  boot() { return Data.intip('auth.boot', {}) || null; },
  rumah() { return belumMember(this.me) ? 'pendaftaran' : this.me && this.me.role === 'admin' ? 'a/beranda' : 'm/beranda'; }
};
const situs = () => { const b = Sesi.boot(), p = Data.intip('publik.beranda', {}), l = Data.intip('publik.landing', {}); return (p && p.situs) || (b && b.situs) || (l && l.situs) || { NAMA_SITUS: NAMA }; };
const lencanaMenu = k => { const b = Sesi.boot(); return b && b.badge && b.badge[k] || 0; };

/* ================= ROUTER ================= */
const Hal = {}, ST = {}, MENU = {
  murid: [{ r: 'm/beranda', l: 'Beranda', i: 'house', bawah: 1 }, { r: 'm/kelas', l: 'Kelas', i: 'graduation-cap', bawah: 2 }, { r: 'm/pesanan', l: 'Pesanan', i: 'shopping-bag', b: 'pesanan', bawah: 3 }, { r: 'm/absensi', l: 'Absensi', i: 'calendar-check' }, { r: 'm/rapor', l: 'Rapor', i: 'chart-column', bawah: 4 }, { r: 'm/testimoni', l: 'Testimoni', i: 'message-square-quote' }, { r: 'm/profil', l: 'Profil', i: 'user', bawah: 5 }],
  admin: [{ r: 'a/beranda', l: 'Beranda', i: 'layout-dashboard', bawah: 1 }, { r: 'a/pesanan', l: 'Pembayaran', lb: 'Pesanan', i: 'receipt-text', b: 'pesanan', bawah: 3 }, { r: 'a/tagihan', l: 'Tagihan', i: 'wallet' }, { r: 'a/pengguna', l: 'Pengguna', i: 'users', b: 'pendaftar', bawah: 4 }, { r: 'a/laporan', l: 'Laporan', i: 'chart-column', bawah: 5 }, { g: 'Konten' }, { r: 'a/kelas', l: 'Kelas', i: 'graduation-cap', b: 'esai', bawah: 2 }, { r: 'a/produk', l: 'Produk', i: 'package' }, { r: 'a/konten', l: 'Halaman Situs', i: 'panels-top-left' }, { r: 'a/landing', l: 'Studio Landing', i: 'wand-sparkles', b: 'testimoni' }, { g: 'Komunikasi' }, { r: 'a/pesan', l: 'Pesan Masuk', i: 'inbox', b: 'pesan' }, { r: 'a/cs', l: 'CS AI', i: 'headset' }, { r: 'a/crm', l: 'Kontak & Notifikasi', i: 'megaphone' }, { r: 'a/pengaturan', l: 'Pengaturan', i: 'settings' }]
};
const naskah = {};
function muatNaskah(u) { return naskah[u] || (naskah[u] = new Promise((ok, gagal) => { const s = document.createElement('script'); s.src = u + '?v=' + VERSI; s.onload = ok; s.onerror = () => { delete naskah[u]; gagal(new ApiError('JARINGAN', 'Berkas aplikasi gagal dimuat. Periksa koneksi lalu coba lagi.')); }; document.head.append(s); })); }
const NASKAH_TATA = { m: ['js/grafik.js', 'js/murid.js'], a: ['js/grafik.js', 'js/admin.js', 'js/studio.js'] };
const Router = {
  seq: 0, kini: null, pertama: true, tunda: false,
  urai(h) { const [jalur, q] = String(h || '').replace(/^#\/?/, '').split('?'), s = jalur.split('/').filter(Boolean).map(x => { try { return decodeURIComponent(x); } catch (e) { return x; } }), pri = s[0] === 'm' || s[0] === 'a'; return { tata: pri ? s[0] : 'p', kunci: pri ? s.slice(0, 2).join('/') : s[0] || 'beranda', id: s[pri ? 2 : 1] || '', q: Object.fromEntries(new URLSearchParams(q || '')) }; },
  async tampil(o) {
    o = o || {}; const seq = ++this.seq, r = this.urai(location.hash), basi = () => seq !== this.seq;
    if (r.tata !== 'p' && !Sesi.me) return location.replace('#/masuk?ke=' + encodeURIComponent(location.hash.replace(/^#\/?/, '')));
    if (r.tata !== 'p' && belumMember(Sesi.me)) return location.replace('#/pendaftaran');
    if (r.tata === 'a' && Sesi.me.role !== 'admin') return location.replace('#/m/beranda');
    if (!o.diam) { Modal.tutup(true); this.lepas(); }
    Kerangka.pasang(r); const isi = $('#isi'); let waktu = null;
    const kerangka = h => { waktu = setTimeout(() => { if (!basi()) { isi.innerHTML = String((h && h.awal && h.awal({ id: r.id, q: r.q })) || Rangka(h && h.rangka)); if (!o.tetap) scrollTo(0, 0); } }, 90); };
    try {
      const nk = NASKAH_TATA[r.tata]; if (nk && !Hal[r.kunci]) { kerangka(); await Promise.all(nk.map(muatNaskah)); clearTimeout(waktu); if (basi()) return; Kerangka.pasang(r); }
      const h = Hal[r.kunci] || Hal['404'], ks = r.kunci + '/' + r.id, c = { id: r.id, q: r.q, kunci: r.kunci, st: ST[ks] || (ST[ks] = {}), basi, h };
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
  segarkanDiam: debounce(() => { const c = Router.kini, f = document.activeElement; if (!c) return; Kerangka.lencana(); if (c.h.tanpaSegar) return; if (Router.kotor || Modal.aktif() || (f && f.closest('#isi') && /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName))) { Router.tunda = true; return; } Router.gambarUlang(); }, 120),
  /* klik tab atau saringan selalu langsung terlihat: bila data sedang diperbarui, pakai yang tampil sekarang lalu ganti begitu yang baru datang */
  gambarUlang() {
    this.tunda = false; const c = this.kini; if (!c) return this.tampil({ tetap: true });
    const minta = c.h.muat ? c.h.muat(c) : [], kurang = minta.filter(x => Data.intip(x[0], x[1]) === undefined); if (kurang.some(x => !(Data.k(x[0], x[1]) in c.peta))) return this.tampil({ diam: true, tetap: true });
    c.data = minta.map(x => { const v = Data.intip(x[0], x[1]); return v === undefined ? c.peta[Data.k(x[0], x[1])] : v; }); this.lukis(c, { diam: true, tetap: true }); Kerangka.lencana();
    if (kurang.length) Promise.all(kurang.map(x => Data.ambil(x[0], x[1], { latar: true }))).then(() => { if (this.kini === c && kurang.every(x => Data.intip(x[0], x[1]) !== undefined)) this.segarkanDiam(); });
  },
  muatKini() { const c = this.kini; return c && c.h.muat ? c.h.muat(c) : []; },
  mintaUntuk(hash) { const r = this.urai(hash), h = Hal[r.kunci]; return h && h.muat && !(r.tata !== 'p' && (!Sesi.me || belumMember(Sesi.me))) ? h.muat({ id: r.id, q: r.q, st: ST[r.kunci + '/' + r.id] || {} }) : []; },
  siapkanMenu() { if (!Sesi.me || belumMember(Sesi.me) || !this.kini || document.hidden) return; const m = MENU[Sesi.me.role] || [], d = [['auth.boot', {}]]; m.forEach(x => { if (x.i && Hal[x.r]) d.push(...this.mintaUntuk('#/' + x.r)); }); Data.siapkan(d); }
};
/* sinyal niat: kursor/jari menyentuh tautan → data diambil sebelum klik */
const niat = {};
['mouseover', 'touchstart', 'focusin'].forEach(ev => document.addEventListener(ev, e => { const a = e.target.closest && e.target.closest('a[href^="#/"]'); if (!a) return; const h = a.getAttribute('href'); if (Date.now() - (niat[h] || 0) < 20000) return; niat[h] = Date.now(); const n = NASKAH_TATA[h.slice(2, 3)]; if (n && h[3] === '/' && Sesi.me) n.forEach(u => muatNaskah(u).catch(() => { })); Data.siapkan(Router.mintaUntuk(h)); }, { passive: true }));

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
function toast(t, k) { let b = $('.toasts'); if (!b) { b = document.createElement('div'); b.className = 'toasts'; b.setAttribute('role', 'status'); b.setAttribute('aria-live', 'polite'); } (Modal.aktif() || document.body).append(b); const e = document.createElement('div'); e.className = 'toast ' + (k || ''); e.innerHTML = String(H`${ikon(k === 'er' ? 'circle-alert' : 'circle-check')}<span>${t}</span>`); b.append(e); while (b.children.length > 3) b.firstChild.remove(); setTimeout(() => e.remove(), k === 'er' ? 6000 : 3500); }
const Kosong = (i, j, t, a) => H`<div class="kosong"><span class="bulat">${ikon(i, 'l')}</span><h3>${j}</h3>${t && H`<p>${t}</p>`}${a && H`<div class="baris" style="justify-content:center">${a}</div>`}</div>`;
const rk = (h, w) => H`<div class="rk" style="height:${h}px;width:${w || '100%'}"></div>`;
const Rangka = t => t === 'produk' ? H`<div class="wadah seksi grid kisi3">${[1, 2, 3, 4, 5, 6].map(() => H`<div class="kartu pad tumpuk">${rk(150)}${rk(18, '80%')}${rk(14, '50%')}${rk(40)}</div>`)}</div>` : t === 'publik' ? H`<div class="wadah seksi tumpuk lega">${rk(120)}${rk(260)}</div>` : H`<div class="tumpuk lega" aria-busy="true">${rk(34, '45%')}<div class="kisist">${[1, 2, 3, 4].map(() => rk(96))}</div>${rk(300)}</div>`;
const STATUS = { 'Menunggu Bayar': 'awas', Terlambat: 'bahaya', Ditolak: 'bahaya', 'Menunggu Verifikasi': 'info', Menunggu: 'awas', Lunas: 'ok', Aktif: 'ok', Terverifikasi: 'ok', Gratis: 'ok', Terbit: 'ok', Draf: '', Arsip: '', Selesai: 'ok', Berjalan: 'info', 'Belum Mulai': '', 'Menunggu Nilai': 'awas', Kedaluwarsa: 'bahaya', Hadir: 'ok', Izin: 'info', 'Tidak Hadir': 'bahaya', Dibuka: 'ok', 'Akan datang': 'info', Baru: 'awas', Dibaca: 'info', Dibalas: 'ok', Terjawab: 'ok', 'Perlu Dijawab': 'awas', Nonaktif: 'bahaya', Terkirim: 'ok', Gagal: 'bahaya', Antri: 'awas', Diproses: 'info', Sah: 'ok', Dicabut: 'bahaya', Terdaftar: 'ok', 'Tidak Terdaftar': 'bahaya', Dihentikan: '' };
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
const LONCENG = { admin: [['pendaftar', 'a/pengguna', 'user-check', 'pendaftar menunggu persetujuan'], ['pesanan', 'a/pesanan', 'receipt-text', 'pembayaran menunggu diperiksa'], ['pesan', 'a/pesan', 'inbox', 'pesan baru dari pengunjung'], ['esai', 'a/kelas', 'pen-line', 'jawaban esai belum dinilai'], ['testimoni', 'a/landing?b=testimoni', 'message-square-quote', 'testimoni member menunggu diperiksa']], murid: [['pesanan', 'm/pesanan', 'wallet', 'tagihan belum dibayar']] };
const isiLonceng = () => (LONCENG[Sesi.me && Sesi.me.role] || []).map(x => [lencanaMenu(x[0]), ...x.slice(1)]).filter(x => x[0]);
const Catatan = (t, k, i) => H`<div class="note ${k || ''}">${ikon(i || (k === 'ok' ? 'circle-check' : k ? 'triangle-alert' : 'info'))}<div>${t}</div></div>`;
function Halaman(hal, n, klik) { if (n < 2) return ''; const a = []; for (let i = 1; i <= n; i++) if (i === 1 || i === n || Math.abs(i - hal) < 2) a.push(i); else if (a[a.length - 1] !== 0) a.push(0); return H`<nav class="hal" aria-label="Halaman"><button data-klik="${klik}" data-v="${hal - 1}" ${hal === 1 ? mentah('disabled') : ''} aria-label="Sebelumnya">${ikon('chevron-left', 's')}</button>${a.map(i => i ? H`<button class="${i === hal ? 'on' : ''}" data-klik="${klik}" data-v="${i}">${i}</button>` : '…')}<button data-klik="${klik}" data-v="${hal + 1}" ${hal === n ? mentah('disabled') : ''} aria-label="Berikutnya">${ikon('chevron-right', 's')}</button></nav>`; }

/* formulir */
let _no = 0;
function Isian(o) {
  const id = 'f' + (++_no), v = o.v === undefined || o.v === null ? '' : o.v, at = mentah((o.wajib ? ' required' : '') + (o.maks ? ' maxlength="' + o.maks + '"' : '') + (o.min !== undefined ? ' min="' + o.min + '"' : '') + (o.auto ? ' autocomplete="' + o.auto + '"' : '') + (o.mode ? ' inputmode="' + o.mode + '"' : '') + (o.mati ? ' disabled' : '') + (o.klik ? ' data-ubah="' + o.klik + '"' : ''));
  if (o.t === 'cek') return H`<label class="cek ${o.penuh ? 'penuh2' : ''}"><input type="checkbox" name="${o.n}" ${v ? mentah('checked') : ''}${at}> ${o.l}</label>`;
  const el = o.t === 'pilih' ? H`<select id="${id}" name="${o.n}"${at}>${(o.opsi || []).map(x => { const [a, b] = Array.isArray(x) ? x : [x, x]; return H`<option value="${a}" ${String(a) === String(v) ? mentah('selected') : ''}>${b}</option>`; })}</select>` : o.t === 'panjang' ? H`<textarea id="${id}" name="${o.n}" placeholder="${o.contoh || ''}" ${o.baris ? mentah('rows="' + o.baris + '"') : ''}${at}>${v}</textarea>` : H`<input id="${id}" name="${o.n}" type="${o.t || 'text'}" value="${v}" placeholder="${o.contoh || ''}"${at}>`;
  return H`<div class="isian ${o.penuh ? 'penuh2' : ''}" data-n="${o.n}"><label for="${id}">${o.l}</label>${el}${o.k && H`<small>${o.k}</small>`}<span class="er" role="alert"></span></div>`;
}
const Berkas = {};
const Unggah = o => { delete Berkas[o.n]; return H`<div class="isian ${o.penuh ? 'penuh2' : ''}" data-n="${o.n}">${o.l && H`<span class="lbl">${o.l}</span>`}<label class="jatuh" data-unggah="${o.n}" data-maks="${o.maks || 5}" ${o.lebar ? mentah('data-lebar="' + o.lebar + '"') : ''}><input type="file" hidden accept="${o.terima || 'image/*'}"><span class="pv">${o.v ? H`<img src="${o.v}" alt="Gambar saat ini">` : H`<span class="bulat">${ikon('cloud-upload')}</span>`}</span><b class="kecil">${o.teks || 'Seret berkas ke sini, atau klik untuk memilih'}</b><small class="k2">${o.k || 'JPG, PNG, atau WebP. Maks. ' + (o.maks || 5) + ' MB'}</small></label><span class="er" role="alert"></span></div>`; };
async function pilihBerkas(l, f) {
  const n = l.dataset.unggah, kotak = l.closest('.isian'), er = $('.er', kotak), maks = +l.dataset.maks; er.textContent = '';
  const boleh = $('input', l).accept, gbr = /^image\/(jpeg|png|webp)$/.test(f.type);
  if (!boleh.split(',').some(x => x.trim() === f.type || (x.trim() === 'image/*' && gbr) || f.name.toLowerCase().endsWith(x.trim()))) { er.textContent = 'Jenis berkas tidak didukung.'; return; }
  if (f.size > maks * 1048576 && !gbr) { er.textContent = 'Berkas lebih dari ' + maks + ' MB.'; return; }
  try {
    let b = f; if (gbr && f.size > 350000) { const k = await kecilkan(f, +l.dataset.lebar); if (k && k.size < f.size) b = k; }                            // foto diperkecil dulu supaya unggah cepat
    if (b.size > maks * 1048576) { er.textContent = 'Berkas lebih dari ' + maks + ' MB.'; return; }
    const b64 = await new Promise((ok, g) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = g; r.readAsDataURL(b); });
    Berkas[n] = { nama: f.name, b64 }; $('.pv', l).innerHTML = gbr ? '<img alt="Pratinjau">' : String(H`<span class="bulat">${ikon('file-check')}</span>`); if (gbr) $('img', l).src = URL.createObjectURL(b); $('b', l).textContent = f.name;
  } catch (e) { er.textContent = 'Berkas tidak dapat dibaca.'; }
}
async function kecilkan(f, maks) { try { const g = await createImageBitmap(f), s = Math.min(1, (maks || 1600) / Math.max(g.width, g.height)), c = document.createElement('canvas'); c.width = Math.round(g.width * s); c.height = Math.round(g.height * s); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(g, 0, 0, c.width, c.height); return await new Promise(ok => c.toBlob(ok, 'image/jpeg', .85)); } catch (e) { return null; } }
function nilaiForm(f) { const o = {}; [...f.elements].forEach(e => { if (!e.name || e.disabled || e.type === 'file') return; if (e.type === 'checkbox') { if (e.dataset.banyak !== undefined) { (o[e.name] = o[e.name] || []); if (e.checked) o[e.name].push(e.value); } else o[e.name] = e.checked; } else if (e.type === 'radio') { if (e.checked) o[e.name] = e.value; } else o[e.name] = e.value; }); return o; }
function galatForm(f, e) {
  $$('.isian', f).forEach(x => { x.classList.remove('salah'); const s = $('.er', x); if (s) s.textContent = ''; });
  if (!e) return; let ada = null; Object.keys(e.fields || {}).forEach(k => { const x = $('.isian[data-n="' + k + '"]', f); if (!x) return; x.classList.add('salah'); $('.er', x).textContent = e.fields[k]; ada = ada || x; });
  if (ada) { const i = $('input,select,textarea', ada); if (i) i.focus(); } else tampilGalat(e);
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
    this.tutup(true); const d = document.createElement('dialog'); if (o.lebar) d.className = 'lebar2'; this.d = d; this.o = o; d.setAttribute('aria-label', o.judul);
    const isi = H`<div class="dk"><h3>${o.judul}</h3><button type="button" class="tik" data-klik="tutup" aria-label="Tutup">${ikon('x')}</button></div><div class="di">${o.isi}</div>${o.kaki && H`<div class="db">${o.kaki}</div>`}`;
    d.innerHTML = String(o.form ? H`<form data-kirim="${o.form}" novalidate style="display:contents">${isi}</form>` : isi);
    d.addEventListener('close', () => { if (this.d === d) this.d = null; const t = $('.toasts', d); if (t) document.body.append(t); d.remove(); if (o.tutup) o.tutup(); if (Router.tunda) Router.segarkanDiam(); });
    d.addEventListener('mousedown', e => { if (e.target === d && !o.form) d.close(); }); document.body.append(d); d.showModal(); if (o.siap) o.siap(d); return d;
  },
  tutup() { if (this.d && this.d.open) this.d.close(); }
};
const Tanya = (judul, isi, ya, bahaya) => new Promise(ok => { let j = false; AKSI.jawabYa = () => { j = true; Modal.tutup(); }; Modal.buka({ judul, isi: isi instanceof Html ? isi : H`<p>${isi}</p>`, kaki: H`<button class="tbl g" data-klik="tutup">Batal</button><button class="tbl ${bahaya ? 'r' : ''}" data-klik="jawabYa">${ya || 'Lanjutkan'}</button>`, tutup: () => ok(j) }); });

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
  cobaLagi: () => Router.tampil(), tutup: () => Modal.tutup(), keluar: async () => { if (await Tanya('Keluar dari akun?', 'Anda bisa masuk lagi kapan saja.', 'Keluar')) Sesi.keluar(); },
  lonceng: () => { const d = isiLonceng(); Modal.buka({ judul: 'Pemberitahuan', isi: d.length ? H`<ul class="lcg">${d.map(x => H`<li><a href="#/${x[1]}"><span class="bulat">${ikon(x[2])}</span><span class="isi1"><b class="angka">${x[0]}</b> ${x[3]}</span>${ikon('chevron-right', 's')}</a></li>`)}</ul>` : Kosong('bell', 'Belum ada yang baru', 'Hal yang perlu Anda periksa akan muncul di sini.') }); },
  menu: () => Kerangka.laci(true), tutupMenu: () => Kerangka.laci(false), naik: () => scrollTo({ top: 0, behavior: 'smooth' }),
  salin: async b => { try { await navigator.clipboard.writeText(b.dataset.v); toast('Tersalin.', 'ok'); } catch (e) { const i = document.createElement('textarea'); i.value = b.dataset.v; b.after(i); i.select(); document.execCommand('copy'); i.remove(); toast('Tersalin.', 'ok'); } },
  kirimVerifikasi: async () => { const d = await T('auth.kirimVerifikasi', {}, { dampak: /^auth/ }); Modal.tutup(); toast(d.sudah ? 'Email Anda sudah terverifikasi.' : 'Tautan dikirim ke ' + Sesi.me.email + '.', 'ok'); if (d.sudah) segarkanBoot(true); },
  tab: (b, c) => { c.st.tab = b.dataset.v; Router.gambarUlang(); },
  segarkan: async b => { sibuk(b, true); try { await Promise.all(Router.muatKini().map(x => Data.ambil(x[0], x[1], { paksa: true }))); Router.gambarUlang(); toast('Data sudah terbaru.', 'ok'); } finally { sibuk(b, false); } },
  tbHal: b => { const id = tbDari(b); TBL[id].s.hal = +b.dataset.v; tbLukis(id); }, tbUrut: b => { const id = tbDari(b), s = TBL[id].s, i = +b.dataset.v; s.urut = [i, s.urut && s.urut[0] === i ? -s.urut[1] : 1]; tbLukis(id); },
  tbChip: b => { const id = tbDari(b), { o, s } = TBL[id]; s.f[o.chip.n] = b.dataset.v; s.hal = 1; $$('.chip', b.parentNode).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); tbLukis(id); },
  tbEkspor: async b => { const id = tbDari(b), { o } = TBL[id], r = barisTersaring(id); if (!r.length) return toast('Tidak ada data untuk diunduh.', 'er'); await muatNaskah('js/ekspor.js'); const kol = o.kolom.filter(k => k.v && k.k); await (b.dataset.v === 'pdf' ? eksporPdf : eksporXlsx)(o.ekspor, kol.map(k => k.k), r.map(x => kol.map(k => k.v(x))), kol.map(k => k.uang)); }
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
const logo = () => { const s = situs(), n = s.NAMA_SITUS || NAMA; return s.LOGO ? H`<img src="${s.LOGO}" alt="${n}">` : H`<b>${n[0]}</b>${n}`; };
const NAV = [['', 'Beranda'], ['layanan', 'Layanan'], ['alur', 'Alur Kerja'], ['portofolio', 'Portofolio'], ['katalog', 'Katalog'], ['kontak', 'Kontak']];
/* landing page ikut tampil di menu situs hanya bila dinyalakan di Studio Landing Page */
const menuSitus = () => { const n = situs().LANDING_MENU; return n ? [NAV[0], ['platform', n], ...NAV.slice(1)] : NAV; };
const Kerangka = {
  tata: null, cap: '',
  pasang(r) {
    const app = $('#app'), me = Sesi.me, s = situs(), cap = [r.tata, me && me.id, me && me.nama, me && me.status, s.NAMA_SITUS, s.LOGO, s.LANDING_MENU, r.tata === 'm' && s.WA_ADMIN].join('|');
    if (this.cap !== cap) {
      this.cap = cap; const lama = $('#isi'), baru = document.createElement('div'); baru.innerHTML = String(r.tata === 'p' ? this.publik(me) : this.dalam(r.tata, me, s));
      if (lama && this.tata === r.tata) this.sisipkan(app, baru, lama);
      else { if (lama && this.tata === null && r.kunci === 'beranda') $('#isi', baru).replaceWith(lama); this.tata = r.tata; app.className = r.tata === 'p' ? '' : 'app'; app.replaceChildren(...baru.childNodes); }
    }
    const k = r.tata === 'p' ? (r.kunci === 'beranda' ? '' : r.kunci === 'produk' ? 'katalog' : r.kunci) : r.kunci; $$('[data-m]').forEach(a => { const on = a.dataset.m === k || (a.dataset.m === 'm/kelas' && /^m\/(belajar|kuis)$/.test(k)); a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }); this.lencana(); if (typeof CS !== 'undefined') CS.pasang();
  },
  /* ganti menu & kepala TANPA memindahkan #isi: fokus, ketikan, dan klik yang sedang berlangsung tidak terputus */
  sisipkan(app, baru, isi) {
    const tetap = [...app.children].find(x => x.contains(isi)), n = [...baru.children], i = n.findIndex(x => x.id === 'isi' || $('#isi', x));
    [...app.children].forEach(x => { if (x !== tetap) x.remove(); }); tetap.before(...n.slice(0, i)); tetap.after(...n.slice(i + 1));
  },
  lencana() { $$('[data-bdg]').forEach(e => { const n = lencanaMenu(e.dataset.bdg); e.hidden = !n; e.textContent = n > 99 ? '99+' : n; }); $$('.lonceng i').forEach(e => { e.hidden = !isiLonceng().length; }); },
  laci(on) { const s = $('.sisi'), t = $('.tirai'); if (s) { s.classList.toggle('on', on); if (t) t.classList.toggle('on', on); } },
  publik(me) {
    const masuk = belumMember(me) ? H`<a class="tbl lebar" href="#/pendaftaran">${ikon('hourglass', 's')} Status Pendaftaran</a>` : me ? H`<a class="tbl lebar" href="#/${Sesi.rumah()}">${ikon('layout-dashboard', 's')} ${me.role === 'admin' ? 'Dashboard' : 'Ruang Belajar'}</a>` : H`<a class="tbl p lebar" style="border-color:transparent" href="#/masuk">Masuk</a><a class="tbl" href="#/daftar">Daftar</a>`;
    const akun = belumMember(me) ? ['pendaftaran', 'Status', 'hourglass'] : me ? [Sesi.rumah(), me.role === 'admin' ? 'Dashboard' : 'Belajar', me.role === 'admin' ? 'layout-dashboard' : 'graduation-cap'] : ['masuk', 'Masuk', 'log-in'], bawah = [['', 'Beranda', 'house'], ['katalog', 'Katalog', 'package'], ['portofolio', 'Portofolio', 'briefcase-business'], ['kontak', 'Kontak', 'message-circle'], akun];
    return H`${DEMO && H`<div class="pita-demo">Mode demo: semua data hanya contoh dan tersimpan di browser ini. <a href="#/masuk">Coba masuk</a></div>`}<header class="nav"><div class="wadah"><a class="logo" href="#/">${logo()}</a><nav aria-label="Menu utama">${menuSitus().map(n => H`<a data-m="${n[0]}" href="#/${n[0]}"><span>${n[1]}</span></a>`)}</nav><div class="aksi"><a class="tik bk lebar" href="#/katalog?cari=1" aria-label="Cari">${ikon('search', 's')}</a>${masuk}${me ? H`<a class="ava sempit" href="#/${akun[0]}" aria-label="${akun[1]}">${inisial(me.nama)}</a>` : ''}<button class="tik sempit" data-klik="menu" aria-label="Buka menu">${ikon('menu')}</button></div></div></header>
    <div class="tirai" data-klik="tutupMenu"></div><aside class="sisi sempit" aria-label="Menu"><div class="baris antara" style="padding:0 6px 14px"><span class="logo">${logo()}</span><button class="tik" style="color:#fff" data-klik="tutupMenu" aria-label="Tutup menu">${ikon('x')}</button></div><nav>${menuSitus().map(n => H`<a data-m="${n[0]}" href="#/${n[0]}"><span>${n[1]}</span></a>`)}${me ? '' : H`<a href="#/masuk" data-m="masuk"><span>Masuk</span></a>`}</nav></aside><main id="isi" tabindex="-1" style="outline:0"></main><footer class="kaki" id="kaki"></footer><nav class="navb sempit" aria-label="Menu bawah">${bawah.map(n => H`<a data-m="${n[0]}" href="#/${n[0]}">${ikon(n[2])}<span>${n[1]}</span></a>`)}</nav>`;
  },
  dalam(t, me, s) {
    const m = MENU[t === 'a' ? 'admin' : 'murid'], tautan = (x, b) => x.g ? H`<small>${x.g}</small>` : H`<a data-m="${x.r}" href="#/${x.r}">${ikon(x.i)}<span>${b && x.lb || x.l}</span>${x.b ? H`<span class="bdg" data-bdg="${x.b}" hidden></span>` : ''}</a>`, wa = waUrl(s.WA_ADMIN, 'Halo, saya ' + me.nama + '. Saya butuh bantuan: ');
    return H`<header class="atasan"><a class="saya" href="#/${t === 'a' ? 'a/pengaturan?t=akun' : 'm/profil'}" aria-label="Akun saya"><span class="ava">${inisial(me.nama)}</span></a><a class="merek isi1" href="#/">${s.LOGO ? logo() : H`<b class="potong">${s.NAMA_SITUS || NAMA}</b>`}<small>${t === 'a' ? 'Admin Panel' : 'Portal Siswa'}</small></a><button class="tik lonceng" data-klik="lonceng" aria-label="Pemberitahuan">${ikon('bell')}<i hidden></i></button><button class="tik" data-klik="menu" aria-label="Buka menu">${ikon('menu')}</button></header><div class="tirai" data-klik="tutupMenu"></div>
    <aside class="sisi"><div class="aku"><span class="ava">${inisial(me.nama)}</span><div class="isi1"><b class="potong">${me.nama}</b><small>${t === 'a' ? 'Admin Panel' : 'Portal Siswa'}</small></div></div><nav aria-label="Menu utama">${m.map(x => tautan(x))}<small>Lainnya</small><a href="#/">${ikon('globe')}<span>Lihat Situs</span></a></nav><div style="flex:1"></div>${t === 'm' && wa ? H`<div class="bantu"><b class="baris" style="color:#fff">${ikon('headset', 's')} Butuh Bantuan?</b><span>Tim kami siap membantu kendala belajar dan pembayaran.</span><a class="tbl k" target="_blank" rel="noopener" href="${wa}">Hubungi Admin</a></div>` : ''}<button class="klr" data-klik="keluar">${ikon('log-out')} Keluar</button></aside>
    <div class="badan">${DEMO && H`<div class="pita-demo">Mode demo: data contoh di browser ini.</div>`}<main id="isi" class="ruang" tabindex="-1" style="outline:0"></main></div><nav class="navb" aria-label="Menu bawah">${m.filter(x => x.bawah).sort((x, y) => x.bawah - y.bawah).map(x => tautan(x, 1))}</nav>`;
  }
};
/* medsos di bawah teks footer: empat yang pertama selalu tampil, sisanya hanya bila tautannya diisi */
const MEDSOS = [['YOUTUBE', 'youtube', 'YouTube', 1], ['TIKTOK', 'tiktok', 'TikTok', 1], ['FACEBOOK', 'facebook', 'Facebook', 1], ['INSTAGRAM', 'instagram', 'Instagram', 1], ['GITHUB', 'github', 'GitHub'], ['LINKEDIN', 'linkedin', 'LinkedIn']];
const Medsos = s => { const adm = Sesi.me && Sesi.me.role === 'admin'; return H`<div class="sos">${MEDSOS.filter(x => x[3] || s[x[0]]).map(x => s[x[0]] ? H`<a href="${amanUrl(s[x[0]])}" target="_blank" rel="noopener" aria-label="${x[2]}" title="${x[2]}">${ikon(x[1])}</a>` : adm ? H`<a class="ksg" href="#/a/pengaturan?t=kontak" aria-label="Isi tautan ${x[2]}" title="Isi tautan ${x[2]}">${ikon(x[1])}</a>` : H`<span class="ksg" role="img" aria-label="${x[2]}, segera hadir" title="${x[2]}">${ikon(x[1])}</span>`)}</div>`; };
function gambarKaki() {
  const k = $('#kaki'); if (!k) return; const s = situs(), d = Data.intip('publik.beranda', {}) || {}, p = d.produk || [], n = s.NAMA_SITUS || NAMA;
  k.innerHTML = String(H`<div class="wadah"><div class="kol"><div><div class="logo">${logo()}</div><p>${s.TENTANG}</p>${Medsos(s)}</div>
  <div><h4>Tautan</h4><ul>${menuSitus().map(x => H`<li><a href="#/${x[0]}">${x[1]}</a></li>`)}</ul></div><div><h4>Kelas & Produk</h4><ul>${p.slice(0, 5).map(x => H`<li><a href="#/produk/${x.id}">${x.judul}</a></li>`)}<li><a href="#/katalog">Lihat semua</a></li></ul></div><div><h4>Layanan</h4><ul>${(d.layanan || []).slice(0, 5).map(x => H`<li><a href="#/layanan">${x.judul}</a></li>`)}</ul></div><div><h4>Akun</h4><ul><li><a href="#/masuk">Masuk</a></li><li><a href="#/daftar">Daftar</a></li><li><a href="#/sertifikat">Cek sertifikat</a></li><li><a href="#/kwitansi">Cek kwitansi</a></li></ul></div></div><div class="tut"><span>© ${wib().slice(0, 4)} ${n}</span><button class="naik" data-klik="naik" aria-label="Kembali ke atas">${ikon('arrow-up')}</button></div></div>`);
}

/* ================= MULAI ================= */
async function segarkanBoot(paksa) {
  if (!Sesi.me) return; const lama = JSON.stringify(Sesi.me), tunggu = belumMember(Sesi.me), d = await Data.ambil('auth.boot', {}, { ttl: paksa ? 0 : 50000, latar: true, paksa }).catch(() => null);
  if (!d || !Sesi.me) return; Kerangka.lencana(); if (JSON.stringify(d.me) === lama) return; const kini = belumMember(d.me);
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
addEventListener('storage', e => {                                                         // tab lain milik murid yang sama: ikut keluar, atau ikut memakai token baru setelah ganti sandi
  if (e.key !== 'kk_sesi' || !Sesi.me || Sesi.me.role === 'admin') return; if (!e.newValue) { Sesi.bersihkan(); return Router.tampil(); }
  try { const n = JSON.parse(e.newValue); if (n.me && n.me.id === Sesi.me.id && n.token) API.token = n.token; } catch (x) { }
});
addEventListener('hashchange', () => Router.tampil());
addEventListener('pagehide', () => Data.simpanKini());                                   // F5 cepat atau tab ditutup: data terakhir tidak hilang
function mulai() {
  Sesi.muat(); Data.pulihkan(); API.hangatkan(); Router.tampil();
  const santai = window.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 2500 }) : f => setTimeout(f, 900);
  santai(async () => { if (Sesi.me) { await Promise.all((NASKAH_TATA[Sesi.me.role === 'admin' ? 'a' : 'm']).map(muatNaskah)).catch(() => { }); await segarkanBoot(); Router.siapkanMenu(); } else Data.siapkan([['publik.beranda', {}], ['publik.katalog', {}], ['publik.portofolio', {}]].concat(situs().LANDING_MENU ? [['publik.landing', {}]] : [])); });
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.KK_TANPA_SW) navigator.serviceWorker.register('sw.js').catch(() => { });
}
