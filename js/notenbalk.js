// Tekent de noten met grepen op één rij. Sleutel en voortekens staan vast, de noten schuiven eronder.
globalThis.Notenbalk = (() => {
  const INKT = '#2f1a0b', RAND = 12;               // RAND: ruimte vóór de eerste en na de laatste noot
  const AFSTAND = 28;                              // ruimte per noot
  const BREED = 320;                               // zoveel past er minstens in beeld: met 7 voortekens nog ruim een octaaf
  const y = stap => 90 - 4 * (stap - 30);          // stap 30 = E4, onderste lijn
  const KRUIS = [38, 35, 39, 36, 33, 37, 34], MOL = [34, 37, 33, 36, 32, 35, 31];
  const symbool = (n, x, yy, extra = '') =>
    `<path ${extra} d="${Symbolen[n]}" fill="${INKT}" transform="translate(${x} ${yy}) scale(.032 -.032)"/>`;

  const TOP = 21, ONDER = 120;                     // ruimte voor G6 boven en F#3 onder
  const BOVEN = TOP - 9 - 26 - 7, HOOG = ONDER + 24 - BOVEN;
  const rij = v => TOP - 9 - (3 - v) * 13;         // ventiel 1 bovenaan, 3 onderaan
  const lijnen = (van, tot) => [0, 1, 2, 3, 4].map(i =>
    `<path d="M${van} ${58 + 8 * i}H${tot}" stroke="${INKT}" stroke-width=".9"/>`).join('');
  const svg = (breed, schaal, inhoud, extra) =>
    `<svg viewBox="0 ${BOVEN} ${breed} ${HOOG}" width="${breed * schaal}" height="${HOOG * schaal}" ${extra}>${inhoud}</svg>`;

  const PAREL = '<defs><radialGradient id="parel" cx=".35" cy=".28"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#f3eae0"/><stop offset="1" stop-color="#cdbfb0"/></radialGradient></defs>';

  // Voortekens krijgen een klasse en letter mee, zodat voortekens.js ze kan laten bewegen
  const TEKENS = { '-1': 'mol', 1: 'kruis', 2: 'dubbelkruis' };
  const merk = (klasse, letter) => `class="${klasse}" data-letter="${letter}"`;

  // Plaats in de toonladder, met een molteken ervoor als de toon lager is dan in majeur
  const trap = (t, x, yy) => t.verlaagd
    ? `<path d="${Symbolen.mol}" transform="translate(${x - 6.4} ${yy - 3}) scale(.0195 -.0195)"/><text x="${x + 2.6}" y="${yy}">${t.trap}</text>`
    : `<text x="${x}" y="${yy}">${t.trap}</text>`;

  // Eén noot met greep en trap; los is het voorteken voor de noot zelf, als dat er is
  function noot(t, x, los) {
    let s = '';
    const yy = y(t.stap);
    for (let v = 1; v <= 3; v++) s += `<circle cx="${x}" cy="${rij(v)}" r="5" fill="${t.greep.includes(v) ? INKT : 'url(#parel)'}" stroke="${INKT}" stroke-width="1"/>`;
    const hulplijn = l => s += `<path d="M${x - 9.5} ${l}h19" stroke="${INKT}" stroke-width="1"/>`;
    for (let l = 98; l <= yy; l += 8) hulplijn(l);
    for (let l = 50; l >= yy; l -= 8) hulplijn(l);
    s += symbool('noot', x - 6.75, yy);
    if (los) s += symbool(los, x - (los === 'mol' ? 15 : 16.5), yy, t.rol === 'verhoogd' ? '' : merk('los', t.naam[0]));
    if (t.rol) s += `<rect x="${x - 12}" y="${ONDER + 4}" width="24" height="18" rx="9" class="pil ${t.rol}"/>`;
    s += `<g class="trap ${t.rol}">${trap(t, x, ONDER + 17.5)}</g>`;
    return `<g class="noot">${s}</g>`;
  }

  // De vaste kop: ventielnummers, sleutel en eventueel de voortekens
  function kop(k, metVoortekens) {
    let s = [1, 2, 3].map(v => `<text x="15" y="${rij(v) + 4}" class="nr">${v}</text>`).join('') + symbool('sleutel', 5, 82);
    if (metVoortekens) (k.kwint > 0 ? KRUIS : MOL).slice(0, Math.abs(k.kwint)).forEach((stap, i) => {
      s += symbool(k.kwint > 0 ? 'kruis' : 'mol', 29 + i * 8, y(stap), merk('vast', 'CDEFGAB'[stap % 7]));
    });
    return s;
  }

  // Maten van de balk, in eenheden van de tekening; schaal rekent ze om naar pixels
  function meet(el, k, aantal, voor, eersteLos) {
    const gewenst = parseFloat(getComputedStyle(el).getPropertyValue('--schaal')) || 1.5;
    const schaal = Math.min(gewenst, el.clientWidth / BREED), totaal = el.clientWidth / schaal;
    const vast = 38 + (voor ? 0 : Math.abs(k.kwint) * 8), zicht = totaal - vast;
    const links = eersteLos ? 20 : RAND;           // plek voor het voorteken van de eerste noot
    // Op brede schermen vullen de noten de balk
    const dx = Math.max(AFSTAND, (zicht - links - RAND) / aantal);
    return { schaal, totaal, vast, zicht, links, dx };
  }

  // Het midden van het zichtbare stuk: de plek in de rij noten (mag tussen twee noten in liggen) en op de balk
  function midden(el) {
    const { schaal, vast, zicht, links, dx } = el.maat;
    return { plek: (el.querySelector('.schuif').scrollLeft / schaal + zicht / 2 - links) / dx, x: vast + zicht / 2 };
  }

  // Tekent in el en zet de toonladder van grondtoon tot grondtoon in het midden,
  // of zo dicht erbij als kan zonder een leeg stuk naast de eerste of laatste noot
  // blad: {k, soort, klinkend}, zie Muziek.noten
  // voor: voortekens voor de noten in plaats van bij de sleutel
  // behoud: laat de noten staan waar ze staan
  function teken(el, { k, soort, klinkend }, { voor = false, behoud = false } = {}) {
    const noten = Muziek.noten(k, soort, klinkend), los = t => voor ? TEKENS[t.teken] : t.los;
    const eerste = noten.findIndex(t => t.rol === 'grondtoon' && t.midi >= (klinkend ? 55 : 57));   // middenregister
    const oud = behoud && midden(el);
    const { schaal, totaal, vast, zicht, links, dx } = el.maat = meet(el, k, noten.length, voor, los(noten[0]));
    const { plek, x } = oud || { plek: eerste + 4, x: vast + zicht / 2 };

    const label = `${Muziek.toonsoortNaam(k)}${k.modus === 'mineur' ? ' ' + soort : ''}: ` +
      noten.map(t => `${t.naam} ${t.greep ? 'ventiel ' + [...t.greep].join(' ') : 'los'}`).join(', ');
    const rijNoten = PAREL + noten.map((t, i) => noot(t, links + (i + .5) * dx, los(t))).join('');
    el.innerHTML = svg(totaal, schaal, lijnen(2, totaal - 2), 'class="lijnen" aria-hidden="true"') +
      svg(vast, schaal, kop(k, !voor), 'aria-hidden="true"') +
      `<div class="schuif" tabindex="0" role="region" aria-label="Noten, schuif opzij voor lager en hoger">${
        svg(links + noten.length * dx + RAND, schaal, rijNoten, `role="img" aria-label="${label}"`)}</div>` +
      // De sleutel met de voortekens is een knop, als er iets te verplaatsen valt
      (k.kwint ? `<button type="button" class="sleutel" aria-label="Voortekens voor de noten" aria-pressed="${voor}" style="top:${(44 - BOVEN) * schaal}px;width:${vast * schaal}px;height:${70 * schaal}px"></button>` : '');
    el.querySelector('.schuif').scrollLeft = (links + plek * dx - (x - vast)) * schaal;   // stopt vanzelf bij de eerste en laatste noot
  }

  // Schuiven met vinger of muis, zelf afgehandeld: in Firefox op Android deed het ingebouwde
  // schuiven het pas nadat de notenbalk opnieuw getekend was.
  function maakSchuifbaar(el) {
    let sleep = null, klok = 0;
    el.addEventListener('pointerdown', e => {
      const vak = e.target.closest('.schuif');
      cancelAnimationFrame(klok);
      if (vak && e.isPrimary && !e.button) sleep = { id: e.pointerId, vak, x: e.clientX, begin: vak.scrollLeft, vorigeX: e.clientX, tijd: e.timeStamp, snelheid: 0, bezig: false };
    });
    el.addEventListener('pointermove', e => {
      if (!sleep || e.pointerId !== sleep.id) return;
      if (!sleep.bezig) {
        if (Math.abs(e.clientX - sleep.x) < 4) return;
        sleep.bezig = true;
        el.setPointerCapture(e.pointerId);
      }
      sleep.vak.scrollLeft = sleep.begin + sleep.x - e.clientX;
      const dt = e.timeStamp - sleep.tijd;
      if (dt > 0) sleep.snelheid = .6 * (sleep.vorigeX - e.clientX) / dt + .4 * sleep.snelheid;
      sleep.vorigeX = e.clientX;
      sleep.tijd = e.timeStamp;
    });
    el.addEventListener('pointerup', e => {
      const s = sleep;
      sleep = null;
      if (!s?.bezig || e.timeStamp - s.tijd > 80 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      let v = s.snelheid, plek = s.vak.scrollLeft, vorige = performance.now();   // uitlopen
      const stap = nu => {
        const dt = Math.min(40, nu - vorige);
        vorige = nu;
        plek += v * dt;
        v *= .996 ** dt;
        s.vak.scrollLeft = plek;
        if (Math.abs(v) > .02 && s.vak.isConnected) klok = requestAnimationFrame(stap);
      };
      klok = requestAnimationFrame(stap);
    });
    el.addEventListener('pointercancel', () => { sleep = null; });
  }
  return { teken, maakSchuifbaar };
})();
