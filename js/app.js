// Verbindt de bediening met de notenbalk. De klinkende toonsoort is de enige bron;
// wat de trompet speelt wordt daaruit berekend.
globalThis.TrompetApp = (() => {
  const $ = id => document.getElementById(id), M = Muziek;
  const OPSLAG = 'trompet-app';
  const staat = { modus: 'majeur', kwint: 0, anders: {}, voor: false, uit: [] };   // voor: voortekens voor de noten; uit: rollen zonder cirkel achter de noot
  try {
    const o = JSON.parse(localStorage.getItem(OPSLAG)) || {};
    if (['majeur', 'mineur'].includes(o.modus)) staat.modus = o.modus;
    if (Number.isInteger(o.kwint)) staat.kwint = M.gangbaar(o.kwint);
    if (o.anders && typeof o.anders === 'object') staat.anders = o.anders;
    staat.voor = o.voor === true;
    if (Array.isArray(o.uit)) staat.uit = o.uit;
  } catch { /* zonder opslag werkt de app gewoon */ }

  const klinkend = () => ({ modus: staat.modus, kwint: staat.kwint });
  const sleutel = k => k.modus + M.mod(k.kwint, 12);
  function trompet() {
    const k = M.naarTrompet(klinkend());
    return (staat.anders[sleutel(k)] && M.andereSpelling(k)) || k;
  }
  // Bij zes voortekens zijn beide schrijfwijzen even gangbaar: toon ze allebei
  const naamKort = k => M.naam(M.grondtoon(k)) + (k.modus === 'mineur' ? 'm' : '');
  const kort = k => (Math.abs(k.kwint) === 6 ? [k, M.andereSpelling(k)] : [k]).map(naamKort);

  const knop = Draaiknop($('knop'), [$('loep-klinkt'), $('loep-bes')], (stand, modus) => {
    const kwint = M.gangbaar(stand);
    if (kwint !== staat.kwint || modus !== staat.modus) tikje();
    Object.assign(staat, { modus, kwint });
    toon();
  });

  let breedte = 0, soort = 'zuiver';               // soort mineur; begint altijd zuiver
  function tekenNoten(behoud) {
    breedte = $('noten').clientWidth;
    Notenbalk.teken($('noten'), trompet(), soort, { voor: staat.voor, uit: staat.uit, behoud: behoud === true });
    for (const b of $('markeringen').children) b.setAttribute('aria-pressed', !staat.uit.includes(b.dataset.rol));
  }
  const bewaar = () => { try { localStorage.setItem(OPSLAG, JSON.stringify(staat)); } catch { /* geen opslag */ } };

  function toon(direct) {
    const k = klinkend(), t = trompet();
    // De knop draait onder twee vaste markeringen: klinkend bovenaan, Bes-trompet twee kwinten verder
    const ring = modus => Array.from({ length: 12 }, (_, i) => kort({ modus, kwint: M.gangbaar(i) }));
    knop.toon({ majeur: ring('majeur'), mineur: ring('mineur') }, M.mod(k.kwint, 12), k.modus, direct);

    // In het midden gelden de namen van de cirkel; 'Schrijf als' geldt alleen voor de bladmuziek
    for (const [id, x] of [['klinkend', k], ['trompet', M.naarTrompet(k)]]) {
      $(id).textContent = kort(x).join('/');
      $(id).classList.toggle('lang', $(id).textContent.length > 5);
    }
    $('titel').textContent = M.toonsoortNaam(t);
    const v = M.voortekens(t), woord = t.kwint > 0 ? ['kruis', 'kruisen'] : ['mol', 'mollen'];
    $('voortekens').textContent = v.length ? `${v.length} ${woord[+(v.length > 1)]}: ${v.join(' ')}` : 'Geen kruisen of mollen';
    const mineur = t.modus === 'mineur';
    $('soorten').hidden = !mineur;
    $('verhoogd').hidden = !mineur || soort === 'zuiver';
    for (const b of $('soorten').children) b.setAttribute('aria-pressed', b.dataset.soort === soort);
    tekenNoten();
    const ander = M.andereSpelling(t);
    $('anders').hidden = !ander;
    if (ander) $('anders').textContent = 'Schrijf als ' + M.toonsoortNaam(ander);
    bewaar();
  }

  $('anders').addEventListener('click', () => {
    const s = sleutel(trompet());
    staat.anders[s] = !staat.anders[s];
    toon();
  });
  $('soorten').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b) { soort = b.dataset.soort; toon(); }
  });
  // Tik op de sleutel: voortekens voor de noten, of weer bij de sleutel
  $('noten').addEventListener('click', e => {
    if (!e.target.closest('.sleutel')) return;
    staat.voor = !staat.voor;
    Notenbalk.wissel($('noten'), trompet(), soort, { voor: staat.voor, uit: staat.uit });
    bewaar();
    if (!e.detail) $('noten').querySelector('.sleutel').focus({ preventScroll: true });   // bediend met toetsen
  });
  // Tik in de legenda: cirkel achter de noten aan of uit; de namen blijven gekleurd
  $('markeringen').addEventListener('click', e => {
    const rol = e.target.closest('button')?.dataset.rol;
    if (!rol) return;
    staat.uit = staat.uit.includes(rol) ? staat.uit.filter(r => r !== rol) : [...staat.uit, rol];
    tekenNoten(true);
    bewaar();
  });
  toon(true);
  const maat = new ResizeObserver(() => { if ($('noten').clientWidth !== breedte) tekenNoten(); });
  maat.observe($('noten'));
  Notenbalk.maakSchuifbaar($('noten'));
  // Na de eerste weergave nog eens tekenen, als de maten zeker vaststaan
  addEventListener('load', () => requestAnimationFrame(() => requestAnimationFrame(tekenNoten)));

  return {
    // De klinkende toonsoort zoals die nu is ingesteld
    klinkend: () => ({ tonica: M.toonklasse(klinkend()), modus: staat.modus }),
    // Voor de toonsoortherkenning: klasse 0 = C ... 11 = B, zoals het klinkt
    zetKlinkend(klasse, modus) {
      Object.assign(staat, M.vanToonklasse(klasse, modus));
      toon();
    },
  };
})();
