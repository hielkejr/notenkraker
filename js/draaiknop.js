// Draaiknop met twaalf standen en twee ringen: majeur buiten, de parallelle mineur binnen.
// Draaien door te slepen, of een toonsoort aantikken.
globalThis.Draaiknop = (el, loepen, bijKeuze) => {
  const RINGEN = { majeur: 39.7, mineur: 26.5 };   // afstand tot het midden in procenten
  const knoppen = {};
  for (const r in RINGEN) knoppen[r] = Array.from({ length: 12 }, (_, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = r;
    b.addEventListener('click', () => { if (!gesleept) kies(i, r); });
    el.append(b);
    return b;
  });
  const elk = f => { for (const r in RINGEN) knoppen[r].forEach((b, i) => f(b, i, r)); };
  // De loepen staan vast: klinkend bovenaan, Bes-trompet 60 graden (twee kwinten) verder
  const LOEPHOEK = [0, 60], VERGROTING = 1.35;
  for (const loep of loepen) loep.innerHTML = '<span></span>'.repeat(3) + '<span class="mineur"></span>'.repeat(3);
  let ring = 'majeur', namen = null;
  let diepte = 0;                                  // plaats van de loepen: 0 = majeurring, 1 = mineurring
  const eind = () => +(ring === 'mineur');
  let stand = 0, hoek = 0, klok = 0, sleep = null, gesleept = false;
  const mod = (a, b) => ((a % b) + b) % b;

  function plaats() {
    elk((b, i, r) => {
      const t = (i * 30 + hoek) * Math.PI / 180;
      b.style.left = 50 + RINGEN[r] * Math.sin(t) + '%';
      b.style.top = 50 - RINGEN[r] * Math.cos(t) + '%';
    });
    const straal = RINGEN.majeur + (RINGEN.mineur - RINGEN.majeur) * diepte;
    loepen.forEach((loep, n) => {
      const midden = Math.round((LOEPHOEK[n] - hoek) / 30), L = LOEPHOEK[n] * Math.PI / 180;
      loep.style.left = 50 + straal * Math.sin(L) + '%';
      loep.style.top = 50 - straal * Math.cos(L) + '%';
      // Vergroot beeld van wat onder de loep ligt: per ring de dichtstbijzijnde naam en de twee
      // ernaast, zodat een andere naam al bij de rand van de loep binnenschuift
      [...loep.children].forEach((tekst, m) => {
        const r = m < 3 ? 'majeur' : 'mineur', plek = midden + m % 3 - 1, t = (plek * 30 + hoek) * Math.PI / 180;
        const naam = namen ? namen[r][mod(plek, 12)] : [], regels = naam.join('\n');
        tekst.style.left = `calc(50% + ${VERGROTING * (RINGEN[r] * Math.sin(t) - straal * Math.sin(L))}cqw)`;
        tekst.style.top = `calc(50% - ${VERGROTING * (RINGEN[r] * Math.cos(t) - straal * Math.cos(L))}cqw)`;
        if (tekst.textContent !== regels) tekst.textContent = regels;
        tekst.classList.toggle('dubbel', naam.length > 1);
      });
    });
  }
  function draaiNaar(doel) {
    cancelAnimationFrame(klok);
    const van = hoek, weg = mod(doel - van + 180, 360) - 180, vanDiepte = diepte, wegDiepte = eind() - diepte;
    const duur = wegDiepte ? 380 : 280;
    if (!weg && !wegDiepte || matchMedia('(prefers-reduced-motion: reduce)').matches) { hoek = mod(doel, 360); diepte = eind(); return plaats(); }
    let begin;
    const stap = nu => {
      begin ??= nu;
      const p = Math.min(1, (nu - begin) / duur);
      const q = 1 - (1 - p) ** 3;
      hoek = van + weg * q;
      diepte = vanDiepte + wegDiepte * q;
      plaats();
      if (p < 1) klok = requestAnimationFrame(stap); else hoek = mod(doel, 360);
    };
    klok = requestAnimationFrame(stap);
  }
  const markeer = () => elk((b, i, r) => {
    const klinkt = i === stand && r === ring;
    b.setAttribute('aria-pressed', klinkt);
    b.tabIndex = klinkt ? 0 : -1;
  });
  function kies(i, r = ring) { stand = mod(i, 12); ring = r; markeer(); draaiNaar(-stand * 30); bijKeuze(stand, ring); }

  const richting = e => {
    const r = el.getBoundingClientRect();
    return Math.atan2(e.clientX - r.left - r.width / 2, r.top + r.height / 2 - e.clientY) * 180 / Math.PI;
  };
  el.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button) return;
    gesleept = false;
    sleep = { id: e.pointerId, x: e.clientX, y: e.clientY, vorige: richting(e) };
  });
  el.addEventListener('pointermove', e => {
    if (!sleep || e.pointerId !== sleep.id) return;
    if (!gesleept) {
      if (Math.hypot(e.clientX - sleep.x, e.clientY - sleep.y) < 8) return;
      gesleept = true;
      cancelAnimationFrame(klok);
      diepte = eind();
      el.setPointerCapture(e.pointerId);
    }
    const r = richting(e);
    hoek += mod(r - sleep.vorige + 180, 360) - 180;
    sleep.vorige = r;
    plaats();
    const nieuw = mod(Math.round(-hoek / 30), 12);
    if (nieuw !== stand) { stand = nieuw; markeer(); bijKeuze(stand, ring); }
  });
  const los = () => {
    if (!sleep) return;
    sleep = null;
    if (gesleept) draaiNaar(-stand * 30);
    setTimeout(() => { gesleept = false; });
  };
  el.addEventListener('pointerup', los);
  el.addEventListener('pointercancel', los);
  el.addEventListener('keydown', e => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key], r = { ArrowUp: 'majeur', ArrowDown: 'mineur' }[e.key];
    if (!d && !r) return;
    e.preventDefault();
    kies(stand + (d || 0), r);
    knoppen[ring][stand].focus();
  });

  return {
    // namen: {majeur, mineur}, per stand een lijst van een of twee schrijfwijzen
    toon(nieuweNamen, nieuweStand, nieuweRing, direct) {
      namen = nieuweNamen;
      elk((b, i, r) => {
        b.textContent = namen[r][i].join('\n');
        b.classList.toggle('dubbel', namen[r][i].length > 1);
      });
      if (sleep && gesleept) return;
      stand = nieuweStand;
      ring = nieuweRing;
      markeer();
      if (direct) { hoek = mod(-stand * 30, 360); diepte = eind(); plaats(); } else draaiNaar(-stand * 30);
    },
  };
};
