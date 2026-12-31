/* awal.js — meminta isi halaman pertama sejak detik pertama, selagi berkas aplikasi yang lain masih diunduh. Dipakai oleh Data di inti.js. */
(function () {
  /* tautan yang dibagikan ke medsos berbentuk ?produk=ID, karena tanda # sering dibuang oleh Facebook. Di sini diubah menjadi alamat aplikasi. */
  var p = /[?&]produk=([\w-]+)/.exec(location.search); if (p) try { history.replaceState(null, '', location.pathname + '#/produk/' + p[1]); } catch (e) { location.hash = '#/produk/' + p[1]; }
  var q = /[?&]artikel=([\w-]+)/.exec(location.search); if (q) try { history.replaceState(null, '', location.pathname + '#/blog/' + q[1]); } catch (e) { location.hash = '#/blog/' + q[1]; }
  var g = (window.KONFIG || {}).GAS_URL, h = location.hash.replace(/^#\/?/, '').split(/[?\/]/)[0], a = { '': 'publik.beranda', layanan: 'publik.beranda', alur: 'publik.beranda', platform: 'publik.landing', blog: /^#?\/?blog\/./.test(location.hash) ? '' : 'publik.blog' }[h];
  if (!g || !a || !window.fetch) return;
  window.KK_AWAL = { a: a, j: fetch(g, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: a, payload: {} }) }).then(function (r) { return r.json(); }) };
  window.KK_AWAL.j.catch(function () { });
})();
