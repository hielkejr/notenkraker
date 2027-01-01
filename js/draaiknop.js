// Draaiknop met twaalf standen en twee ringen: majeur buiten, de parallelle mineur binnen.
// Draaien door te slepen, of een toonsoort aantikken. Twee vaste loepen vergroten wat eronder ligt.
// Eén loep is gekozen: een aangetikte toonsoort komt daaronder te staan. Een loep kies je door hem
// een seconde vast te houden en los te laten.
// namen: {majeur, mineur}, per stand een lijst van een of twee schrijfwijzen
// bijKeuze(stand, ring): andere toonsoort bovenaan. bijVast(): lang genoeg vastgehouden. bijLoep(n): loep n gekozen
globalThis.Draaiknop = (el, loepen, namen, { bijKeuze, bijVast, bijLoep }) => {
  const { mod } = Muziek;
  const RINGEN = { majeur: 39.7, mineur: 26.5 };   // afstand tot het midden in procenten
  const LOEPHOEK = [0, 60], VERGROTING = 1.35;     // klinkend bovenaan, Bes-trompet twee kwinten verder
  const TIK = 350, VASTHOUDEN = 1000;              // ms: een tik op een loep is korter dan TIK

  let stand = 0, ring = 'majeur', gekozen = 0;     // de keuze: wat er bovenaan staat, en welke loep geldt
  let hoek = 0, diepte = 0;                        // wat er te zien is; diepte van de loepen: 0 = majeurring, 1 = mineurring
  let klok = 0, sleep = null, geenKlik = false;    // geenKlik: er is gesleept of vastgehouden
  const eindHoek = () => -stand * 30, eindDiepte = () => +(ring === 'mineur');

  // Plek ten opzichte van het midden; 0 graden is bovenaan
  const punt = (straal, graden) => {
    const t = graden * Math.PI / 180;
    return { x: straal * Math.sin(t), y: -straal * Math.cos(t) };
  };
  const zet = (e, { x, y }, eenheid = '%') => {
    e.style.left = `calc(50% + ${x}${eenheid})`;
    e.style.top = `calc(50% + ${y}${eenheid})`;
  };
  const schrijf = (e, naam) => {
    e.textContent = naam.join('\n');
    e.classList.toggle('dubbel', naam.length > 1);
  };

  const knoppen = Object.keys(RINGEN).flatMap(r => namen[r].map((naam, i) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: r });
    schrijf(b, naam);
    b.addEventListener('click', () => { if (!geenKlik) kies(i, r); });
    el.append(b);
    return { b, i, r };
  }));
  // Een loep toont per ring de dichtstbijzijnde naam en de twee ernaast, zodat een andere naam
  // al bij de rand van de loep binnenschuift
  const glazen = loepen.map((loep, n) => ({
    loep,
    graden: LOEPHOEK[n],
    teksten: Object.keys(RINGEN).flatMap(r => [-1, 0, 1].map(naast => {
      const tekst = Object.assign(document.createElement('span'), { className: r });
      loep.append(tekst);
      return { tekst, r, naast, i: null };
    })),
  }));

  // De stand onder de gekozen loep
  const onderLoep = () => mod(stand + LOEPHOEK[gekozen] / 30, 12);

  function plaats() {
    for (const { b, i, r } of knoppen) zet(b, punt(RINGEN[r], i * 30 + hoek));
    const straal = RINGEN.majeur + (RINGEN.mineur - RINGEN.majeur) * diepte;
    for (const { loep, graden, teksten } of glazen) {
      const midden = punt(straal, graden), dichtst = Math.round((graden - hoek) / 30);
      zet(loep, midden);
      for (const t of teksten) {
        const plek = dichtst + t.naast, p = punt(RINGEN[t.r], plek * 30 + hoek), i = mod(plek, 12);
        zet(t.tekst, { x: VERGROTING * (p.x - midden.x), y: VERGROTING * (p.y - midden.y) }, 'cqw');
        if (t.i !== i) schrijf(t.tekst, namen[t.r][t.i = i]);
      }
    }
  }
  function markeer() {
    for (const { b, i, r } of knoppen) {
      const actief = i === onderLoep() && r === ring;
      b.setAttribute('aria-pressed', actief);
      b.tabIndex = actief ? 0 : -1;
    }
    loepen.forEach((loep, n) => loep.classList.toggle('gekozen', n === gekozen));
  }

  // Zet de knop op de gekozen stand, met een animatie of direct
  function draai(direct) {
    cancelAnimationFrame(klok);
    const van = hoek, weg = mod(eindHoek() - van + 180, 360) - 180;
    const vanDiepte = diepte, wegDiepte = eindDiepte() - diepte;
    if (direct || !weg && !wegDiepte || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      hoek = mod(eindHoek(), 360);
      diepte = eindDiepte();
      return plaats();
    }
    const duur = wegDiepte ? 380 : 280;
    let begin;
    const stap = nu => {
      begin ??= nu;
      const p = Math.min(1, (nu - begin) / duur), q = 1 - (1 - p) ** 3;
      hoek = van + weg * q;
      diepte = vanDiepte + wegDiepte * q;
      plaats();
      if (p < 1) klok = requestAnimationFrame(stap);
    };
    klok = requestAnimationFrame(stap);
  }
  // Zet stand i onder de gekozen loep
  function kies(i, r) {
    stand = mod(i - LOEPHOEK[gekozen] / 30, 12);
    ring = r;
    markeer();
    draai();
    bijKeuze(stand, ring);
  }

  const richting = e => {
    const r = el.getBoundingClientRect();
    return Math.atan2(e.clientX - r.left - r.width / 2, r.top + r.height / 2 - e.clientY) * 180 / Math.PI;
  };
  // De loepen laten aanrakingen door naar de knop eronder; hier blijkt of er een onder de vinger ligt
  const loepOnder = e => loepen.findIndex(loep => {
    const r = loep.getBoundingClientRect();
    return Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) <= r.width / 2;
  });
  function laatLos() {                             // einde van het vasthouden van een loep
    clearTimeout(sleep.wacht);
    loepen[sleep.loep]?.classList.remove('klaar');
  }
  el.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button) return;
    geenKlik = false;
    const s = sleep = { id: e.pointerId, x: e.clientX, y: e.clientY, vorige: richting(e), bezig: false, loep: loepOnder(e), vast: false, tijd: e.timeStamp };
    if (s.loep >= 0) s.wacht = setTimeout(() => {
      s.vast = geenKlik = true;
      loepen[s.loep].classList.add('klaar');
      bijVast();
    }, VASTHOUDEN);
  });
  el.addEventListener('contextmenu', e => e.preventDefault());   // anders breekt Android het vasthouden af
  el.addEventListener('pointermove', e => {
    if (!sleep || e.pointerId !== sleep.id) return;
    if (!sleep.bezig) {
      if (Math.hypot(e.clientX - sleep.x, e.clientY - sleep.y) < 8) return;
      sleep.bezig = geenKlik = true;
      laatLos();
      cancelAnimationFrame(klok);
      diepte = eindDiepte();
      el.setPointerCapture(e.pointerId);
    }
    const r = richting(e);
    hoek += mod(r - sleep.vorige + 180, 360) - 180;
    sleep.vorige = r;
    plaats();
    const nieuw = mod(Math.round(-hoek / 30), 12);
    if (nieuw !== stand) { stand = nieuw; markeer(); bijKeuze(stand, ring); }
  });
  const los = e => {
    if (!sleep || e.pointerId !== sleep.id) return;
    const s = sleep;
    laatLos();
    sleep = null;
    if (s.loep >= 0 && e.timeStamp - s.tijd > TIK) geenKlik = true;   // te vroeg losgelaten: niets doen
    if (s.bezig) draai();
    else if (s.vast && e.type === 'pointerup' && s.loep !== gekozen) {
      gekozen = s.loep;
      markeer();
      bijLoep(gekozen);
    }
    setTimeout(() => { geenKlik = false; });       // pas na de klik die op het loslaten volgt
  };
  el.addEventListener('pointerup', los);
  el.addEventListener('pointercancel', los);
  el.addEventListener('keydown', e => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key], r = { ArrowUp: 'majeur', ArrowDown: 'mineur' }[e.key];
    if (!d && !r) return;
    e.preventDefault();
    kies(onderLoep() + (d || 0), r || ring);
    knoppen.find(k => k.i === onderLoep() && k.r === ring).b.focus();
  });

  return {
    toon(nieuweStand, nieuweRing, nieuweLoep, direct) {
      if (sleep?.bezig) return;                    // de vinger bepaalt de stand
      stand = nieuweStand;
      ring = nieuweRing;
      gekozen = nieuweLoep;
      markeer();
      draai(direct);
    },
  };
};
