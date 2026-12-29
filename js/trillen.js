// Voelbare tikjes bij de bediening. De Android-app geeft ze door aan het toestel (zie MainActivity.java);
// in een browser gebeurt het rechtstreeks, als die trillen ondersteunt.
globalThis.Trillen = (() => {
  const tril = (soort, ms) => {
    if (globalThis.NotenkrakerApp?.tril) NotenkrakerApp.tril(soort);
    else navigator.vibrate?.(ms);
  };
  return {
    stand: () => tril('stand', 8),    // de kwintencirkel klikt naar een andere toonsoort
    knop: () => tril('knop', 20),     // een knop is ingedrukt
  };
})();
