// Verplaatst de voortekens tussen de sleutel en de noten, met een animatie. Elk voorteken bij de sleutel
// splitst zich naar zijn noten in beeld, en op de terugweg komen ze daar weer samen.
globalThis.Voortekens = (() => {
  const DUUR = 260, NA_ELKAAR = 12;                // milliseconden: per voorteken, en tussen twee voortekens
  const EASING = 'cubic-bezier(.45,.05,.25,1)';
  const svg = naam => document.createElementNS('http://www.w3.org/2000/svg', naam);

  // Waar alles nu op het scherm staat
  function meet(el) {
    const lijst = q => [...el.querySelectorAll(q)].map(e => ({ e, letter: e.dataset.letter, plek: e.getBoundingClientRect() }));
    return { vast: lijst('.vast'), los: lijst('.los'), namen: lijst('.naam'), vak: el.querySelector('.schuif').getBoundingClientRect() };
  }

  // De noten schuiven een stukje mee, want de ruimte naast de sleutel verandert
  function schuifNoten(el, oud, nieuw) {
    const midden = nieuw.vak.left + nieuw.vak.width / 2, afstand = n => Math.abs(n.plek.left - midden);
    const i = nieuw.namen.indexOf(nieuw.namen.reduce((a, b) => afstand(b) < afstand(a) ? b : a));
    const dx = oud.namen[i].plek.left - nieuw.namen[i].plek.left;
    el.querySelector('.schuif svg').animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], { duration: DUUR, easing: EASING });
  }

  // Laat een kopie van een voorteken in de laag van de ene naar de andere plek gaan
  function vlieg(laag, schaal, teken, van, naar, delay, zicht = [1, 1]) {
    const g = svg('g'), kopie = svg('path');
    kopie.setAttribute('d', teken.e.getAttribute('d'));
    kopie.setAttribute('fill', teken.e.getAttribute('fill'));
    kopie.setAttribute('transform', `scale(${.032 * schaal} ${-.032 * schaal})`);
    g.append(kopie);
    laag.append(g);
    const nul = kopie.getBoundingClientRect();
    const beeld = (plek, opacity) => ({ transform: `translate(${plek.left - nul.left}px,${plek.top - nul.top}px)`, opacity });
    return g.animate([beeld(van, zicht[0]), beeld(naar, zicht[1])], { duration: DUUR, easing: EASING, delay, fill: 'both' }).finished;
  }

  function verplaats(el, k, soort, voor) {
    el.querySelector('.vlucht')?.remove();         // vorige animatie nog bezig
    const oud = meet(el);
    Notenbalk.teken(el, k, soort, { voor, behoud: true });
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const nieuw = meet(el);
    schuifNoten(el, oud, nieuw);

    const { vast } = voor ? oud : nieuw, noten = voor ? nieuw : oud;
    const los = noten.los.filter(({ plek }) => plek.left > noten.vak.left + 4 && plek.right < noten.vak.right - 4);
    const laag = svg('svg');
    laag.setAttribute('class', 'vlucht');
    laag.setAttribute('aria-hidden', 'true');
    el.append(laag);
    const vluchten = vast.flatMap((v, i) => {
      const ga = (van, naar, zicht) => vlieg(laag, el.maat.schaal, v, van, naar, i * NA_ELKAAR, zicht);
      const doelen = los.filter(l => l.letter === v.letter);
      if (!doelen.length) return ga(v.plek, v.plek, voor ? [1, 0] : [0, 1]);   // geen noot in beeld: ter plekke vervagen
      return doelen.map(l => voor ? ga(v.plek, l.plek) : ga(l.plek, v.plek));
    });

    // De echte voortekens verschijnen pas als de kopieën er zijn
    const echte = (voor ? los : vast).map(t => t.e);
    for (const e of echte) e.style.visibility = 'hidden';
    Promise.allSettled(vluchten).then(() => {
      for (const e of echte) e.style.visibility = '';
      laag.remove();
    });
  }
  return { verplaats };
})();
