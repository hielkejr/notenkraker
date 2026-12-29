// Voelbaar tikje bij elke stap van de kwintencirkel. De Android-app geeft het door aan het toestel
// (zie MainActivity.java); in een browser gebeurt het rechtstreeks, als die trillen ondersteunt.
globalThis.tikje = () => {
  if (globalThis.NotenkrakerApp?.tik) NotenkrakerApp.tik();
  else navigator.vibrate?.(8);
};
