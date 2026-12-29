// Bewaart de hele app op het apparaat. De twee regels hieronder worden ingevuld door maak-sw.mjs:
// verandert er een bestand, dan verandert de versie en haalt de browser alles in één keer opnieuw op.
const VERSIE = '181119419d78';
const BESTANDEN = ["./","manifest.webmanifest","css/lettertype.css","css/stijl.css","js/app.js","js/draaiknop.js","js/installeren.js","js/luisteren.js","js/muziek.js","js/notenbalk.js","js/symbolen.js","js/toonsoort-model.js","js/toonsoort.js","js/trillen.js","pictogrammen/pictogram-192.png","pictogrammen/pictogram-512.png","pictogrammen/vullend-192.png","pictogrammen/vullend-512.png"];
const NAAM = 'notenkraker-', OPSLAG = NAAM + VERSIE;

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(OPSLAG);
  await c.addAll(BESTANDEN.map(b => new Request(b, { cache: 'reload' })));
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  // Alleen eigen oude versies weg: andere pagina's op hetzelfde adres delen deze opslag
  for (const n of await caches.keys()) if (n.startsWith(NAAM) && n !== OPSLAG) await caches.delete(n);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const c = await caches.open(OPSLAG);
    return await c.match(e.request, { ignoreSearch: true })
      || (e.request.mode === 'navigate' && await c.match('./'))
      || fetch(e.request);
  })());
});
