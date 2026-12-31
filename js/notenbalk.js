// Tekent de noten met grepen op één rij. Sleutel en voortekens staan vast, de noten schuiven eronder.
globalThis.Notenbalk = (() => {
  const INKT = '#2f1a0b', DX = 30, RAND = 12, STRAAL = 10.5;    // DX: ruimte per noot, RAND: vóór de eerste en na de laatste
  const y = stap => 90 - 4 * (stap - 30);          // stap 30 = E4, onderste lijn
  const KRUIS = [38, 35, 39, 36, 33, 37, 34], MOL = [34, 37, 33, 36, 32, 35, 31];
  const symbool = (n, x, yy, kleur = INKT) =>
    `<path d="${Symbolen[n]}" fill="${kleur}" transform="translate(${x} ${yy}) scale(.032 -.032)"/>`;

  const TOP = 21, ONDER = 120;                     // ruimte voor G6 boven en F#3 onder
  const BOVEN = TOP - 9 - 26 - 7, HOOG = ONDER + 24 - BOVEN;
  const rij = v => TOP - 9 - (3 - v) * 13;         // ventiel 1 bovenaan, 3 onderaan
  const lijnen = (van, tot) => [0, 1, 2, 3, 4].map(i =>
    `<path d="M${van} ${58 + 8 * i}H${tot}" stroke="${INKT}" stroke-width=".9"/>`).join('');
  const svg = (breed, schaal, inhoud, extra) =>
    `<svg viewBox="0 ${BOVEN} ${breed} ${HOOG}" width="${breed * schaal}" height="${HOOG * schaal}" ${extra}>${inhoud}</svg>`;

  const TEKENS = { '-1': 'mol', 1: 'kruis', 2: 'dubbelkruis' };

  function noot(t, x, los, cirkel) {
    let s = '';
    const yy = y(t.stap);
    // Gekleurde cirkel achter de noot, met de balklijnen er weer overheen; kleuren per rol staan in stijl.css
    if (cirkel) {
      s += `<circle class="cirkel ${t.rol}" cx="${x}" cy="${yy}" r="${STRAAL}"/>`;
      for (let l = 58; l <= 90; l += 8) {
        const b = Math.sqrt(Math.max(0, STRAAL ** 2 - (l - yy) ** 2));
        if (b) s += `<path d="M${x - b} ${l}h${2 * b}" stroke="${INKT}" stroke-width=".9"/>`;
      }
    }
    for (let v = 1; v <= 3; v++) s += `<circle cx="${x}" cy="${rij(v)}" r="5" fill="${t.greep.includes(v) ? INKT : 'url(#parel)'}" stroke="${INKT}" stroke-width="1"/>`;
    const hulplijn = l => s += `<path d="M${x - 9.5} ${l}h19" stroke="${INKT}" stroke-width="1"/>`;
    for (let l = 98; l <= yy; l += 8) hulplijn(l);
    for (let l = 50; l >= yy; l -= 8) hulplijn(l);
    s += symbool('noot', x - 6.75, yy);
    if (los) s += symbool(los, x - (los === 'mol' ? 15 : 16.5), yy);
    if (t.rol) s += `<rect x="${x - 12}" y="${ONDER + 4}" width="24" height="18" rx="9" class="pil ${t.rol}"/>`;
    return s + `<text x="${x}" y="${ONDER + 17.5}" class="naam ${t.rol}${t.naam.length > 2 ? ' lang' : ''}">${t.naam}</text>`;
  }

  // Tekent in el en zet de toonladder van grondtoon tot grondtoon in het midden,
  // of zo dicht erbij als kan zonder een leeg stuk naast de eerste of laatste noot
  // voor: voortekens voor de noten in plaats van bij de sleutel. uit: rollen zonder cirkel achter de noot.
  // behoud: laat dezelfde noten in beeld staan
  function teken(el, k, soort, { voor = false, uit = [], behoud = false } = {}) {
    const oud = behoud && el.querySelector('.schuif'), m = el.maat;
    const plek = oud && m && ((oud.scrollLeft + oud.clientWidth / 2) / m.schaal - m.links) / m.dx;   // noot in het midden
    const noten = Muziek.noten(k, soort), n = Math.abs(k.kwint), breedte = el.clientWidth;
    // Zo groot dat er ook met 7 voortekens een octaaf in beeld is
    const schaal = Math.min(parseFloat(getComputedStyle(el).getPropertyValue('--schaal')) || 1.5, breedte / (94 + 8 * DX));
    const vast = 38 + (voor ? 0 : n * 8);
    let kop = symbool('sleutel', 5, 82);
    if (!voor) (k.kwint > 0 ? KRUIS : MOL).slice(0, n).forEach((stap, i) =>
      kop += symbool(k.kwint > 0 ? 'kruis' : 'mol', 29 + i * 8, y(stap)));
    [1, 2, 3].forEach(v => kop += `<text x="15" y="${rij(v) + 4}" class="nr">${v}</text>`);

    const zicht = breedte / schaal - vast, eerste = noten.findIndex(t => t.rol === 'grondtoon' && t.midi >= 57);  // middenregister
    const los = t => voor ? TEKENS[t.teken] : t.los, links = los(noten[0]) ? 20 : RAND;   // plek voor het voorteken van de eerste noot
    const dx = Math.max(DX, (zicht - links - RAND) / noten.length);   // op brede schermen vullen de noten de balk
    const midden = links + (typeof plek === 'number' ? plek : eerste + 3.5 + .5) * dx, breed = links + RAND + noten.length * dx;
    const tekst = noten.map(t => `${t.naam} ${t.greep ? 'ventiel ' + [...t.greep].join(' ') : 'los'}`).join(', ');
    el.innerHTML = svg(breedte / schaal, schaal, lijnen(2, breedte / schaal - 2), 'class="lijnen" aria-hidden="true"') +
      svg(vast, schaal, kop, 'aria-hidden="true"') +
      `<div class="schuif" tabindex="0" role="region" aria-label="Noten, schuif opzij voor lager en hoger">${
        svg(breed, schaal, `<defs><radialGradient id="parel" cx=".35" cy=".28"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#f3eae0"/><stop offset="1" stop-color="#cdbfb0"/></radialGradient></defs>` +
          noten.map((t, i) => noot(t, links + (i + .5) * dx, los(t), t.rol && !uit.includes(t.rol))).join(''),
          `role="img" aria-label="${Muziek.toonsoortNaam(k)}${k.modus === 'mineur' ? ' ' + soort : ''}: ${tekst}"`)}</div>` +
      // De sleutel met de voortekens is een knop, als er iets te verplaatsen valt
      (n ? `<button type="button" class="sleutel" aria-label="Voortekens voor de noten" aria-pressed="${voor}" style="top:${(44 - BOVEN) * schaal}px;width:${vast * schaal}px;height:${70 * schaal}px"></button>` : '');
    el.maat = { schaal, links, dx };
    el.querySelector('.schuif').scrollLeft = (midden - zicht / 2) * schaal;   // stopt vanzelf bij de eerste en laatste noot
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
