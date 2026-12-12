/* Guarda la app para que funcione sin conexión. Los datos (data/*.json) se piden primero a la red. */
const CACHE = 'murales-v13';
const BASE = ['./', 'index.html', 'styles.css', 'gotas.css', 'fonts/PermanentMarker-Regular.ttf', 'app.js', 'plantillas.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'img/banda-top.jpg', 'img/banda-mapa.jpg', 'img/banda-calle.jpg', 'img/banda-mas.jpg'];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(BASE)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.hostname.endsWith('openstreetmap.org')) return;
  e.respondWith(
    fetch(e.request).then((r) => {
      if (r.ok || r.type === 'opaque') { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copia)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
