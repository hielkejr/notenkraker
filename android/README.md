# Notenkraker voor Android

Kleine app die de webapp op https://hielkejr.github.io/notenkraker/ toont. Wijzigingen aan de webapp komen vanzelf mee; een nieuwe APK is alleen nodig als er iets in deze map verandert.

- Gebruikt internet, trillen en, bij de eerste keer luisteren na toestemming, de microfoon.
- Geeft het tikje uit `js/trillen.js` door aan het toestel.
- Trekt het verloop van de pagina door achter de systeembalken; de pagina zelf blijft ertussen.
- De eerste keer is internet nodig; daarna werkt de app ook zonder.
- Werkt vanaf Android 8.

## Bouwen

Nodig: JDK 17 of nieuwer en de Android SDK (platform 36).

    ./gradlew assembleRelease -Psleutel=/pad/naar/sleutel.properties

De APK staat daarna in `app/build/outputs/apk/release/`; kopieer hem naar `Notenkraker.apk` in deze map, want daar wijst de downloadlink naar. `sleutel.properties` bevat `bestand` (de keystore, in dezelfde map), `alias` en `wachtwoord`. De sleutel hoort niet in deze repository. Zonder dezelfde sleutel kan een nieuwe APK niet over de oude heen geïnstalleerd worden.

Verhoog bij elke nieuwe APK `versionCode` in `app/build.gradle`.
