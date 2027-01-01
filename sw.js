// Bewaart de hele app op het apparaat. De twee regels hieronder worden ingevuld door maak-sw.mjs:
// verandert er een bestand, dan verandert de versie en haalt de browser alles in één keer opnieuw op.
const VERSIE = '0f2ea151709e';
const BESTANDEN = ["./","manifest.webmanifest","css/lettertype.css","css/stijl.css","js/app.js","js/draaiknop.js","js/installeren.js","js/luisteren.js","js/muziek.js","js/notenbalk.js","js/symbolen.js","js/toonsoort-model.js","js/toonsoort.js","js/trillen.js","js/voortekens.js","pictogrammen/pictogram-192.png","pictogrammen/pictogram-512.png","pictogrammen/vullend-192.png","pictogrammen/vullend-512.png"];
const NAAM = 'notenkraker-', OPSLAG = NAAM + VERSIE;

// De app is één pagina; andere adressen, zoals android/Notenkraker.apk, zijn gewone bestanden op de server
const isApp = url => ['', 'index.html'].includes(url.split(/[?#]/)[0].slice(self.registration.scope.length));

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(OPSLAG);
  await c.addAll(BESTANDEN.map(b => new Request(b, { cache: 'reload' })));
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  // Alleen eigen oude versies weg: andere pagina's op hetzelfde adres delen deze opslag
  for (const n of await caches.keys()) if (n.startsWith(NAAM) && n !== OPSLAG) await caches.delete(n);
  await self.clients.claim();
  // Tot 30 dec 2026 gaf sw.js bij elk adres de app terug, ook bij de APK. Staat zo'n kapotte pagina open,
  // laad die dan opnieuw. Niet op wachten: het laden wacht zelf op het einde van 'activate'.
  for (const w of await self.clients.matchAll({ type: 'window' })) if (!isApp(w.url)) w.navigate(w.url).catch(() => {});
})()));

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  const pagina = e.request.mode === 'navigate';
  if (pagina && !isApp(e.request.url)) return;
  e.respondWith((async () => {
    const c = await caches.open(OPSLAG);
    return await c.match(e.request, { ignoreSearch: true })
      || (pagina && await c.match('./'))
      || fetch(e.request);
  })());
});
