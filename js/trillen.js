// Voelbaar tikje bij elke stap van de kwintencirkel. De Android-app geeft het door aan het toestel
// (zie MainActivity.java); in een browser gebeurt het rechtstreeks, als die trillen ondersteunt.
globalThis.tikje = () => {
  const STERKTE = .8;                       // 0 tot 1; hier aanpassen, daar is geen nieuwe APK voor nodig
  const app = globalThis.NotenkrakerApp;
  if (app?.tril) app.tril(STERKTE);
  else if (app?.tik) app.tik();             // Android-app 1.1 tot en met 1.4
  else navigator.vibrate?.(8);
};
