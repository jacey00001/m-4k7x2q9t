/* Guarda la app para que funcione sin conexión. Los datos (data/*.json) se piden primero a la red. */
const CACHE = 'murales-v16';
const CAL = 'murales-cal';  // el evento de calendario que deja la página (ver «seguimiento.ics» abajo)
const BASE = ['./', 'index.html', 'styles.css', 'gotas.css', 'fonts/PermanentMarker-Regular.ttf', 'app.js', 'plantillas.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'img/banda-top.jpg', 'img/banda-mapa.jpg', 'img/banda-calle.jpg', 'img/banda-mas.jpg', 'data/semilla.json', 'data/senales.json'];
let PRISA = 0;  // hasta esta hora, con mala cobertura, se responde con lo guardado sin esperar a la red

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(BASE)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== CAL).map((k) => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.hostname.endsWith('openstreetmap.org')) return;
  // «Añadir al calendario»: solo desde la caché, nunca de la red; si no hay nada, 204 para que la página se quede donde está.
  if (url.origin === self.location.origin && url.pathname.endsWith('/seguimiento.ics')) {
    e.respondWith(caches.open(CAL).then((c) => c.match('seguimiento.ics')).then((r) => r || new Response(null, { status: 204 }), () => new Response(null, { status: 204 })));
    return;
  }
  // Primero la red. Si tarda más de 2,5 s y hay copia guardada, se usa la copia (la red sigue y la actualiza igualmente).
  const red = fetch(e.request);
  e.waitUntil(red.then((r) => {
    if (r.ok || r.type === 'opaque') { const copia = r.clone(); return caches.open(CACHE).then((c) => c.put(e.request, copia)); }
  }).catch(() => {}));
  const guardada = () => caches.match(e.request, { ignoreSearch: true }).catch(() => undefined);
  e.respondWith(new Promise((ok) => {
    let hecho = false;
    const da = (r) => { if (!hecho) { hecho = true; ok(r); } };
    red.then(da, () => guardada().then((c) => da(c || Response.error())));  // sin conexión: la copia guardada
    setTimeout(() => guardada().then((c) => { if (c && !hecho) { PRISA = Date.now() + 30000; da(c); } }), Date.now() < PRISA ? 0 : 2500);
  }));
});
