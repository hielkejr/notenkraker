// Verplaatst de voortekens tussen de sleutel en de noten, met een animatie. Elk voorteken bij de sleutel
// splitst zich naar zijn noten in beeld, en op de terugweg komen ze daar weer samen. De noten blijven
// staan; alleen aan het begin van de rij schuiven ze mee, omdat de sleutel dan meer of minder plek inneemt.
globalThis.Voortekens = (() => {
  const TIMING = { duration: 260, easing: 'cubic-bezier(.45,.05,.25,1)', fill: 'both' };
  const svg = naam => document.createElementNS('http://www.w3.org/2000/svg', naam);

  // Waar alles nu op het scherm staat
  function meet(el) {
    const lijst = q => [...el.querySelectorAll(q)].map(e => ({ e, letter: e.dataset.letter, plek: e.getBoundingClientRect() }));
    return { vast: lijst('.vast'), los: lijst('.los'), trappen: lijst('.trap'), vak: el.querySelector('.schuif').getBoundingClientRect() };
  }

  // Elke noot, met greep en trap, begint op zijn oude plek
  function schuifNoten(oud, nieuw, schaal) {
    nieuw.trappen.forEach(({ e, plek }, i) => {
      const dx = (oud.trappen[i].plek.left - plek.left) / schaal;
      if (Math.abs(dx) > .5) e.closest('.noot').animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], TIMING);
    });
  }

  // Laat een kopie van een voorteken in de laag van de ene naar de andere plek gaan
  function vlieg(laag, schaal, teken, van, naar, zicht = [1, 1]) {
    const g = svg('g'), kopie = svg('path');
    kopie.setAttribute('d', teken.e.getAttribute('d'));
    kopie.setAttribute('fill', teken.e.getAttribute('fill'));
    kopie.setAttribute('transform', `scale(${.032 * schaal} ${-.032 * schaal})`);
    g.append(kopie);
    laag.append(g);
    const nul = kopie.getBoundingClientRect();
    const beeld = (plek, opacity) => ({ transform: `translate(${plek.left - nul.left}px,${plek.top - nul.top}px)`, opacity });
    return g.animate([beeld(van, zicht[0]), beeld(naar, zicht[1])], TIMING).finished;
  }

  function verplaats(el, blad, voor) {
    el.querySelector('.vlucht')?.remove();         // vorige animatie nog bezig
    const oud = meet(el);
    Notenbalk.teken(el, blad, { voor, behoud: true });
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const nieuw = meet(el), { schaal } = el.maat;
    schuifNoten(oud, nieuw, schaal);

    const { vast } = voor ? oud : nieuw, noten = voor ? nieuw : oud;
    const los = noten.los.filter(({ plek }) => plek.left > noten.vak.left + 4 && plek.right < noten.vak.right - 4);
    const laag = svg('svg');
    laag.setAttribute('class', 'vlucht');
    laag.setAttribute('aria-hidden', 'true');
    el.append(laag);
    const vluchten = vast.flatMap(v => {
      const doelen = los.filter(l => l.letter === v.letter);
      if (!doelen.length) return vlieg(laag, schaal, v, v.plek, v.plek, voor ? [1, 0] : [0, 1]);   // geen noot in beeld: ter plekke vervagen
      return doelen.map(l => voor ? vlieg(laag, schaal, v, v.plek, l.plek) : vlieg(laag, schaal, v, l.plek, v.plek));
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
