/* hp.js — beranda dan bilah atas di HP & tablet (di bawah 1024 px), bergaya aplikasi dompet digital.
   Semua angka, ikon, dan tautan diambil dari menu serta data yang sudah ada. Di PC berkas ini tidak mengubah apa pun. */
const MQ_HP = matchMedia('(max-width:1023px)');
const diHp = () => MQ_HP.matches;
MQ_HP.addEventListener('change', () => { if (Router.kini && /^(beranda|m\/beranda|a\/beranda)$/.test(Router.kini.kunci)) Router.gambarUlang(); });

/* tombol mata: angka uang bisa disembunyikan (diingat di HP ini saja) */
const angkaTertutup = () => { try { return localStorage.getItem('kk_tutup_angka') === '1'; } catch (e) { return false; } };
const uangHp = (v, ringkas) => angkaTertutup() ? 'Rp\u00a0••••••' : ringkas ? rupiahRingkas(v) : rupiah(v);
AKSI.mataHp = () => { try { localStorage.setItem('kk_tutup_angka', angkaTertutup() ? '' : '1'); } catch (e) { } Router.gambarUlang(); };
const MataHp = () => H`<button type="button" class="gp-mata" data-klik="mataHp" aria-label="${angkaTertutup() ? 'Tampilkan angka' : 'Sembunyikan angka'}" aria-pressed="${angkaTertutup() ? 'true' : 'false'}">${ikon(angkaTertutup() ? 'eye-off' : 'eye', 's')}</button>`;
const SegarHp = () => H`<button type="button" class="gp-segar" data-klik="segarkan" aria-label="Segarkan data" title="Segarkan data">${ikon('refresh-cw', 's')}</button>`;
/* pil keamanan di bilah atas beranda (hanya terlihat di HP) */
const PilHp = (me, ke) => H`<a class="gp-pil" href="#/${ke}">${ikon(me.pin ? 'shield-check' : 'shield', 's')}<span>${me.pin ? 'Akun aman' : 'Aktifkan PIN'}</span></a>`;

/* kepala berwarna: sapaan, angka besar, dua tombol samping, satu baris kabar, chip ringkasan */
const KepalaHp = o => H`<header class="gp-kepala">${o.latar || ''}
  <div class="gp-atas"><div class="gp-saldo"><p class="gp-salam"><span>${o.salam}${o.nama ? H` <b>${o.nama}</b>` : ''}</span>${o.ekstra || ''}</p>
    <div class="gp-angka">${o.teks ? H`<h1 class="teks">${o.angka}</h1>` : H`<h1 class="angka">${o.angka}</h1>`}${o.mata || ''}</div><p class="gp-ket">${o.ket}</p></div>
    <div class="gp-aksi">${o.tombol.map(t => H`<a href="#/${t[0]}">${ikon(t[1])}<span>${t[2]}</span></a>`)}</div></div>
  ${o.kabar ? H`<a class="gp-kabar" href="${o.kabar[0]}" ${o.kabar[3] ? mentah('target="_blank" rel="noopener"') : ''}><i>${ikon(o.kabar[1], 's')}</i><span class="potong">${o.kabar[2]}</span>${ikon('chevron-right', 's')}</a>` : ''}
  ${o.chip && o.chip.length ? H`<nav class="gp-chip" aria-label="Ringkasan">${o.chip.map(c => H`<a href="#/${c[0]}" ${c[4] ? mentah('data-klik="' + c[4] + '"') : ''}>${ikon(c[1], 's')}<span>${c[2] === '' ? '' : H`<b class="angka">${c[2]}</b> `}${c[3]}</span>${ikon('chevron-right', 's')}</a>`)}</nav>` : ''}
</header>`;

/* kisi menu: tujuh pintasan, tombol ke-8 membuka semua menu */
const tandaHp = (n, kata) => n ? (n > 99 ? '99+' : n) + ' ' + kata : '';
const KisiHp = d => H`<nav class="gp-kartu gp-kisi" aria-label="Menu cepat">${d.slice(0, 7).map(x => H`<a href="#/${x[0]}"><span>${ikon(x[1])}${x[3] ? H`<i class="gp-tanda">${x[3]}</i>` : ''}</span>${x[2]}</a>`)}<button type="button" data-klik="menu"><span>${ikon('layout-grid')}</span>Lihat semua</button></nav>`;
/* isi kisi dari menu peran (hak akses ikut berlaku). Bentuk: 'rute' atau ['rute', ikon, label, tanda]. */
const menuHp = (t, daftar, nama) => {
  const m = menuSaya(t), sudah = {};
  return daftar.map(x => {
    const rute = Array.isArray(x) ? x[0] : x, r = m.find(y => y.r === rute);
    if (sudah[rute] || (!r && rute !== 'katalog')) return null;
    sudah[rute] = 1;
    return Array.isArray(x) ? x : [r.r, r.i, (nama && nama[r.r]) || r.lb || r.l, tandaHp(r.b ? lencanaMenu(r.b) : 0, 'baru')];
  }).filter(Boolean);
};
/* deretan lingkaran: tiga teratas + "Semua" */
const BulatHp = (d, semua, label) => d.length ? H`<nav class="gp-kartu gp-bulat" aria-label="${label}">${d.slice(0, 3).map(x => H`<a href="#/${x.ke}"><span>${x.isi || inisial(x.judul)}${x.tanda ? H`<i>${x.tanda}</i>` : ''}</span><small>${x.judul}</small></a>`)}<a href="#/${semua[0]}"><span class="gp-semua">${ikon(semua[1])}</span><small>${semua[2]}</small></a></nav>` : '';
/* kartu geser berisi hal yang perlu diperhatikan */
const PromoHp = (judul, d) => d.length ? H`<section class="gp-promo"><h2>${judul}</h2><div>${d.map(x => H`<a href="#/${x.ke}" ${x.klik ? mentah('data-klik="' + x.klik + '"') : ''}><span><small>${x.label}</small><b>${x.judul}</b><em>${x.ket}</em></span><i>${ikon(x.ikon)}</i></a>`)}</div></section>` : '';
const BerandaHp = (kepala, isi) => H`<div class="gp">${KepalaHp(kepala)}<div class="gp-lembar">${isi}</div></div>`;

/* gambar slide sebagai latar kepala berwarna: gambar yang sama dengan halaman depan, berganti sendiri, tanpa memakan tempat */
const LatarHp = (c, pub) => {
  const s = (pub && pub.situs) || {}, buka = s.HERO_GAMBAR && (s.HERO_MODE === 'penuh' || s.HERO_MODE === 'polos') ? [{ gambar: s.HERO_GAMBAR, asal: 0 }] : [];
  const d = buka.concat(((pub && pub.slide) || SLIDE_BAWAAN).map((x, i) => ({ gambar: x.gambar, asal: i + 1 }))); if (!d.length) return '';
  const k = c.st.slaid = Math.min(c.st.slaid || 0, d.length - 1);
  return H`<div class="slaid gp-latar" aria-hidden="true">${d.map((x, i) => H`<div class="lembar ${i === k ? 'on' : ''}" data-asal="${x.asal}"><img class="${/^gambar\//.test(x.gambar) ? 'bawaan' : ''}" src="${x.gambar}" alt="" decoding="async" referrerpolicy="no-referrer"></div>`)}</div>`;
};

/* ---------- pengunjung (halaman depan) ---------- */
function KepalaSitusHp(s, angka, wa) {
  const me = Sesi.me, tunggu = me && belumMember(me), TUJUAN = { 'Proyek portofolio': 'portofolio' };
  const tombol = !me ? [['daftar', 'user-plus', 'Daftar'], ['masuk', 'log-in', 'Masuk']]
    : [tunggu ? ['pendaftaran', 'hourglass', 'Status'] : [Sesi.rumah(), staf(me) ? 'layout-dashboard' : 'graduation-cap', staf(me) ? 'Dashboard' : 'Belajar'], ['katalog', 'shopping-cart', 'Katalog']];
  return { salam: me ? salam() + ',' : 'Selamat datang di', nama: '', teks: 1, angka: me ? me.nama : s.NAMA_SITUS || NAMA, ket: s.TAGLINE || 'Jasa aplikasi, produk digital, dan kelas pemrograman', tombol: tombol, ekstra: TombolTema(me ? 'sy' : ''),
    kabar: wa ? [wa, 'message-circle', 'Konsultasi gratis lewat WhatsApp', 1] : ['#/kontak', 'message-circle', 'Konsultasi gratis, kirim pesan'],
    chip: (angka || []).map(x => [TUJUAN[x[2]] || 'katalog', x[0], x[1].toLocaleString('id-ID'), x[2].split(' ')[0]]) };
}
function SitusHp(c, s, st, d, angka, wa) {
  const kepala = KepalaSitusHp(s, angka, wa);
  kepala.latar = LatarHp(c, { situs: s, slide: d.slide });
  if (Sesi.me && Sesi.me.utama) kepala.ekstra = H`${kepala.ekstra}<button type="button" class="gp-segar" data-klik="gantiSlideIni" aria-label="Ganti gambar slide ini" title="Ganti gambar slide ini">${ikon('image-up', 's')}</button>`;
  return BerandaHp(kepala, H`${KisiHp([['katalog', 'package', 'Katalog'], ['layanan', 'code-xml', 'Layanan'], ['alur', 'route', 'Alur Kerja'], ['portofolio', 'briefcase-business', 'Portofolio'], adaBlog() ? ['blog', 'newspaper', 'Blog'] : ['platform', 'globe', 'Platform'], ['sertifikat', 'badge-check', 'Cek Sertifikat'], ['kontak', 'headset', 'Konsultasi']])}
    ${BulatHp((d.produk || []).map(p => ({ ke: 'produk/' + p.id, judul: p.judul, isi: Gambar(p) })), ['katalog', 'layout-grid', 'Semua'], 'Produk unggulan')}`);
}

/* ---------- murid & klien proyek ---------- */
function MuridHp(d, P, bawah, latar) {
  const kelas = d.milik.filter(m => m.jenis === 'Kelas'), l = kelas.find(k => !k.habis && k.persen < 100), tamat = kelas.length && kelas.every(k => k.persen >= 100), sesi = d.jadwal.find(j => keadaanSesi(j) !== 'Selesai');
  const aktif = (P || []).filter(p => p.status === 'Aktif'), klien = !kelas.length && aktif.length, pr = aktif[0], tunggak = (P || []).reduce((a, p) => a + (p.tunggak || 0), 0);
  const kepala = Object.assign({ salam: salam() + ',', nama: Sesi.me.nama }, klien ? {
    angka: tunggak ? uangHp(tunggak) : pr.persen + '%', mata: tunggak ? MataHp() : '', ket: tunggak ? 'Tagihan proyek belum dibayar' : 'Progres ' + pr.nama,
    tombol: [['m/proyek', 'folder-open', 'Proyek'], ['m/pesanan', 'wallet', 'Bayar']], kabar: ['#/m/proyek/' + pr.id, 'folder-open', pr.nama + ' · ' + pr.tahap + ' · ' + pr.persen + '%'],
    chip: [['m/proyek', 'folder-open', aktif.length, 'Proyek aktif'], ['m/pesanan', 'wallet', d.tagihan, 'Tagihan'], ['m/kelas', 'graduation-cap', d.kelas_aktif, 'Kelas aktif'], ['m/rapor', 'chart-line', d.progres + '%', 'Progres'], ['m/absensi', 'calendar-check', d.kehadiran === null ? '–' : d.kehadiran + '%', 'Kehadiran'], ['m/panduan', 'book-open', '', 'Panduan']]
  } : {
    angka: kelas.length ? d.progres + '%' : 'Mulai belajar', teks: !kelas.length, ket: kelas.length ? 'Progres belajar, ' + d.kelas_aktif + ' kelas aktif' : 'Pilih kelas pertama Anda',
    tombol: [['katalog', 'plus', 'Tambah Kelas'], ['m/absensi', 'calendar-check', 'Absensi']],
    kabar: l ? ['#/m/belajar/' + l.id, 'circle-play', 'Lanjutkan: ' + l.judul] : tamat ? ['#/m/rapor', 'trophy', 'Semua kelas selesai, lihat sertifikat'] : ['#/katalog', 'graduation-cap', kelas.length ? 'Pilih kelas berikutnya' : 'Lihat katalog kelas'],
    chip: [['m/kelas', 'graduation-cap', d.kelas_aktif, 'Kelas aktif'], ['m/absensi', 'calendar-check', d.kehadiran === null ? '–' : d.kehadiran + '%', 'Kehadiran'], ['m/rapor', 'badge-check', d.sertifikat, 'Sertifikat']]
  });
  const absen = ['m/absensi', 'calendar-check', 'Absensi'];
  const kisi = menuHp('m', [klien ? 'm/proyek' : absen, ['m/rapor', 'badge-check', 'Sertifikat', tandaHp(d.sertifikat, 'terbit')], ['m/pesanan', 'wallet', 'Tagihan', tandaHp(d.tagihan, 'bayar')], ['katalog', 'shopping-cart', 'Tambah Kelas'], 'm/kelas', klien ? absen : 'm/proyek', 'm/testimoni', 'm/panduan', 'm/profil']);
  const bulat = klien ? BulatHp(aktif.map(p => ({ ke: 'm/proyek/' + p.id, judul: p.nama, tanda: p.persen + '%' })), ['m/proyek', 'folder-open', 'Semua'], 'Proyek saya')
    : BulatHp(kelas.map(k => ({ ke: k.habis ? 'm/pesanan' : 'm/belajar/' + k.id, judul: k.judul, tanda: k.persen + '%' })), ['m/kelas', 'layout-grid', 'Semua'], 'Kelas saya');
  const promo = [];
  if (d.tagihan) promo.push({ ke: 'm/pesanan', label: 'Tagihan', judul: d.tagihan + ' tagihan belum dibayar', ket: 'Bayar sekarang', ikon: 'wallet' });
  if (!l && !tamat) promo.push({ ke: 'katalog', label: 'Mulai belajar', judul: kelas.length ? 'Pilih kelas berikutnya' : 'Pilih kelas pertama Anda', ket: 'Kelas terstruktur dengan video, kuis, dan sertifikat.', ikon: 'graduation-cap' });
  if (sesi) promo.push({ ke: 'm/absensi', label: 'Sesi live ' + statusSesi(sesi).toLowerCase(), judul: sesi.judul, ket: tgl(sesi.buka) + ', ' + sesi.buka.slice(11) + ' WIB', ikon: 'calendar-clock' });
  kepala.latar = latar;
  return BerandaHp(kepala, H`${kisi.length ? KisiHp(kisi) : ''}${bulat}${PromoHp('Untuk Anda', promo)}<div class="tumpuk lega">${bawah}</div>`);
}

/* ---------- admin ---------- */
const promoTugasHp = d => isiLonceng().map(x => { const esai = x[1] === 'a/kelas?t=esai'; return { ke: esai ? 'a/kelas' : x[1], klik: esai ? 'keEsai' : '', label: 'Perlu diperiksa', judul: x[0] + ' ' + x[3], ket: x[1] === 'a/pesanan' && d.menunggu && d.menunggu.n ? 'Total ' + uangHp(d.menunggu.jumlah) : esai ? 'Nilai sekarang' : 'Ketuk untuk membuka', ikon: x[2] }; });
const bulatKelasHp = d => BulatHp((d.kelas || []).map(k => ({ ke: 'a/kelas/' + k.id, judul: k.judul, tanda: k.persen + '%' })), ['a/kelas', 'layout-grid', 'Semua'], 'Progres kelas');
function AdminHp(d, catatan, bawah, latar) {
  const p = d.penjualan, kini = p[p.length - 1], lalu = p[p.length - 2], persen = d.penyelesaian === null ? '–' : d.penyelesaian + '%';
  const kisi = menuHp('a', [['a/pesanan', 'badge-check', 'Verifikasi Bayar', tandaHp(d.menunggu.n, 'cek')], 'a/tagihan', 'a/produk', 'a/pesan', 'a/kelas', 'a/pengguna', 'a/proyek', 'a/blog', 'a/konten'], { 'a/proyek': 'Proyek Klien' });
  return BerandaHp({ latar: latar, salam: salam() + ',', nama: Sesi.me.nama, ekstra: SegarHp(), angka: uangHp(kini.jumlah), mata: MataHp(), ket: 'Penjualan bulan ini' + (lalu.jumlah ? ', bulan lalu ' + uangHp(lalu.jumlah, 1) : ''),
    tombol: [['a/pesanan', 'badge-check', 'Verifikasi'], ['a/laporan', 'chart-column', 'Laporan']],
    kabar: d.murid_baru ? ['#/a/pengguna', 'user-check', d.murid_baru + ' pendaftar baru minggu ini'] : ['#/', 'globe', 'Lihat situs Anda'],
    chip: [['a/pesanan', 'receipt-text', d.menunggu.n, 'Perlu dicek'], ['a/pengguna', 'users', d.murid_aktif, 'Murid aktif'], ['a/laporan', 'chart-line', persen, 'Progres kelas']] },
    H`${BerkasServer()}${KisiHp(kisi)}${bulatKelasHp(d)}${PromoHp('Perlu tindakan Anda', promoTugasHp(d))}${catatan}<div class="tumpuk lega">${bawah}</div>`);
}

/* ---------- guru/admin ---------- */
function GuruHp(d, bawah, latar) {
  const me = Sesi.me, s = d.sesi[0], buka = s && s.buka <= wib().slice(0, 16), kepala = { salam: salam() + ',', nama: me.nama, ekstra: SegarHp(), latar: latar };
  if (!d.kelas_ajar && !me.izin.length) return BerandaHp(Object.assign(kepala, { teks: 1, angka: 'Belum ada kelas', ket: 'Menunggu penugasan dari Super Admin', tombol: [['a/panduan', 'book-open', 'Panduan']] }),
    H`<div class="kartu">${Kosong('graduation-cap', 'Belum ada kelas untuk Anda', 'Minta Super Admin menentukan kelas yang Anda ajar. Setelah itu kelasnya langsung muncul di sini.')}</div>`);
  const kisi = menuHp('a', ['a/kelas', 'a/pengguna', 'a/laporan', 'a/pesanan', 'a/pesan', 'a/tagihan', 'a/produk', 'a/blog', 'a/proyek', 'a/konten', 'a/pengaturan', 'a/panduan'], { 'a/proyek': 'Proyek Klien' });
  const promo = (s ? [{ ke: 'a/kelas/' + s.produk_id, label: buka ? 'Sesi sedang berlangsung' : 'Sesi berikutnya', judul: s.judul, ket: tgl(s.buka) + ', ' + s.buka.slice(11) + '. Kode ' + s.token, ikon: 'calendar-check' }] : []).concat(promoTugasHp(d));
  return BerandaHp(Object.assign(kepala, { angka: d.kelas_ajar + ' kelas', ket: 'Kelas yang Anda ajar, ' + d.murid_aktif + ' murid aktif', tombol: [['a/kelas', 'graduation-cap', 'Kelas'], ['a/pengguna', 'users', 'Murid']],
    kabar: s ? ['#/a/kelas/' + s.produk_id, 'calendar-check', (buka ? 'Berlangsung: ' : 'Berikutnya: ') + s.judul + ' · kode ' + s.token] : ['#/a/kelas', 'calendar-check', 'Belum ada sesi live terjadwal'],
    chip: [['a/kelas', 'pen-line', d.esai, 'Esai menunggu', 'keEsai'], ['a/pengguna', 'users', d.murid_aktif, 'Murid aktif'], ['a/laporan', 'chart-line', d.penyelesaian === null ? '–' : d.penyelesaian + '%', 'Progres']] }),
    H`${kisi.length ? KisiHp(kisi) : ''}${bulatKelasHp(d)}${PromoHp('Perlu tindakan Anda', promo)}<div class="tumpuk lega">${bawah}</div>`);
}
