/* sw.js — berkas statis dibuka dari penyimpanan lokal lalu disegarkan di latar. Data dari server TIDAK pernah disimpan di sini. */
const VERSI = '1.9.0', NAMA = 'kk-' + VERSI, INTI = ['./', 'index.html', 'css/style.css?v=1.9.0', 'js/config.js?v=1.9.0', 'js/awal.js?v=1.9.0', 'js/ikon.js?v=1.9.0', 'js/inti.js?v=1.9.0', 'js/hp.js?v=1.9.0', 'js/publik.js?v=1.9.0', 'js/cs.js?v=1.9.0', 'js/ai-setup.js?v=1.9.0', 'js/grafik.js?v=1.9.0', 'js/murid.js?v=1.9.0', 'js/ujian.js?v=1.9.0', 'js/kartu.js?v=1.9.0', 'js/klien.js?v=1.9.0', 'js/blog.js?v=1.9.0', 'js/panduan.js?v=1.9.0', 'font/caladea-400.woff2', 'font/caladea-700.woff2', 'gambar/ikon.svg', 'gambar/logo-terang.webp', 'gambar/logo-gelap.webp', 'gambar/slide-kelas.svg', 'gambar/slide-produk.svg', 'gambar/slide-jasa.svg', 'manifest.json'];
self.addEventListener('install', e => { e.waitUntil(caches.open(NAMA).then(c => c.addAll(INTI.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.indexOf('kk-') === 0 && n !== NAMA).map(n => caches.delete(n)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate' || /config\.js/.test(u.pathname)) {                       // halaman & alamat server: jaringan dulu supaya pembaruan langsung terlihat
    e.respondWith(fetch(e.request).then(r => { if (r.ok) { const s = r.clone(); caches.open(NAMA).then(c => c.put(e.request, s)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html')))); return;
  }
  e.respondWith(caches.open(NAMA).then(c => c.match(e.request).then(ada => { const baru = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }); if (ada) { baru.catch(() => { }); return ada; } return baru; })));
});
