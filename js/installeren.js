// Maakt de app bruikbaar zonder internet en haalt nieuwe versies vanzelf op (zie sw.js).
(() => {
  if (!('serviceWorker' in navigator) || window !== window.top) return;
  let nieuw = false, aangeraakt = false;
  const hadVersie = !!navigator.serviceWorker.controller;
  const luistert = () => document.getElementById('luister').classList.contains('aan');
  // Herladen mag alleen als niemand er last van heeft; de gekozen toonsoort blijft bewaard
  const ververs = () => {
    if (nieuw && !luistert() && (document.hidden || !aangeraakt)) { nieuw = false; location.reload(); }
  };
  for (const soort of ['pointerdown', 'keydown']) addEventListener(soort, () => { aangeraakt = true; }, { capture: true });
  navigator.serviceWorker.addEventListener('controllerchange', () => { nieuw = hadVersie; ververs(); });

  addEventListener('load', async () => {
    try {
      const sw = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) ververs(); else sw.update().catch(() => {});
      });
    } catch { /* zonder service worker werkt de app gewoon, alleen niet offline */ }
  });
})();
