// Service worker MENTA-QU: aplikasi & teks Al-Qur'an tetap bisa dibuka tanpa internet.
const VERSION = 'mentaqu-web-1.0.0';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css', 'font/amiri.ttf',
  'js/app.js', 'js/ui.js', 'js/cloud.js', 'js/fb.js', 'js/config.js', 'js/progress.js', 'js/kunci.js', 'js/stages.js',
  'js/kunciui.js', 'js/mengaji.js', 'js/admin.js', 'js/quran.js', 'js/audio.js', 'js/speech.js', 'js/matcher.js',
  'js/vendor/preact-htm.js', 'data/sholat.json',
  'img/logo-imtaq.png', 'img/logo-sekolah.png', 'img/foto-sekolah.jpg', 'img/icon-192.png'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // Firebase & murattal langsung ke internet
  e.respondWith(caches.open(VERSION).then(async cache => {
    const hit = await cache.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(res => { if (res.ok) cache.put(e.request, res.clone()); return res; }).catch(() => hit);
    return hit || net; // tampil cepat dari cache, diperbarui di latar belakang
  }));
});
