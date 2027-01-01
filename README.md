# Notenkraker

Webapp voor Bes-trompet: kies een toonsoort op de kwintencirkel en zie de toonladder, voortekens en grepen. Bij mineur kies je tussen zuiver, harmonisch en melodisch. Onder elke noot staat de plaats in de toonladder, van 1 (de grondtoon) tot en met 7, in mineur met ♭3, ♭6 en ♭7. De grondtoon, de andere pentatonische noten en de verhoogde noten hebben elk een eigen kleur. De twee loepjes op de cirkel tonen de klinkende toonsoort en die voor Bes-trompet. Houd er een vast om die te kiezen: de noten en de toonsoort die je aantikt horen dan bij dat loepje. De grepen zijn altijd die van de Bes-trompet.

Tik op de sleutel om de voortekens voor de noten zelf te zetten, en nog een keer om ze terug te zetten.

De app herkent ook de toonsoort van muziek via de microfoon. Dat gebeurt helemaal op het apparaat zelf; er wordt niets opgenomen of verstuurd.

<img src="afbeeldingen/notenkraker-mineur.png" width="260" alt="Notenkraker met het loepje voor Bes-trompet gekozen en daaronder de harmonische toonladder van B mineur, met grepen">
<img src="afbeeldingen/notenkraker-luisteren.png" width="260" alt="Notenkraker luistert mee via de microfoon: een golfvorm met daaronder 'Mogelijk C majeur of A mineur'">

De app is te installeren vanuit de browser en werkt daarna ook zonder internet.

## Android-app

Er is ook een kleine Android-app die deze webapp toont. [Download de APK](https://hielkejr.github.io/notenkraker/android/Notenkraker.apk); de code staat in [`android/`](android/README.md).

## Opbouw

Statische webapp zonder bouwstap; `index.html` is het beginpunt.

- `js/muziek.js`: theorie (spelling, transpositie, grepen).
- `js/notenbalk.js`: tekent de noten. `js/symbolen.js`: muzieksymbolen als paden.
- `js/voortekens.js`: laat de voortekens bewegen tussen de sleutel en de noten.
- `js/draaiknop.js`: de kwintencirkel. `js/app.js`: verbindt alles.
- `js/luisteren.js`: microfoonknop. `js/toonsoort.js` en `js/toonsoort-model.js`: de toonsoortherkenning.
- `js/trillen.js`: voelbaar tikje bij elke stap van de kwintencirkel.
- `js/installeren.js` en `sw.js`: werken zonder internet en nieuwe versies ophalen.

Draai na elke wijziging `node maak-sw.mjs`. Zonder die stap krijgen bestaande gebruikers de wijziging niet te zien.

Lokaal bekijken: `python3 -m http.server` en dan `http://localhost:8000`.

## Licenties van onderdelen

- Letter Libre Caslon Text en muzieksymbolen uit Bravura: SIL Open Font License 1.1.
- Neuraal netwerk in `js/toonsoort-model.js`: bijgetrainde versie van "key_cnn" uit [madmom_models](https://github.com/CPJKU/madmom_models) van Filip Korzeniowski en Gerhard Widmer, CC BY-NC-SA 4.0. Niet voor commercieel gebruik.

De volledige teksten staan in `licenties/`.
