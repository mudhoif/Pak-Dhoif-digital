/* awal.js — meminta isi halaman pertama sejak detik pertama, selagi berkas aplikasi yang lain masih diunduh. Dipakai oleh Data di inti.js. */
(function () {
  var g = (window.KONFIG || {}).GAS_URL, h = location.hash.replace(/^#\/?/, '').split(/[?\/]/)[0], a = { '': 'publik.beranda', layanan: 'publik.beranda', alur: 'publik.beranda', platform: 'publik.landing' }[h];
  if (!g || !a || !window.fetch) return;
  window.KK_AWAL = { a: a, j: fetch(g, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: a, payload: {} }) }).then(function (r) { return r.json(); }) };
  window.KK_AWAL.j.catch(function () { });
})();
