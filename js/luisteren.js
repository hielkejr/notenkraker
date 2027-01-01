// Verbindt de herkenning (toonsoort.js) met de microfoonknop en de draaiknop.
(() => {
  const $ = id => document.getElementById(id), M = Muziek, A = TrompetApp, knop = $('luister');
  const naam = t => M.toonsoortNaam(M.vanToonklasse(t.tonica, t.modus));
  // "A mineur, C majeur of F majeur"
  const opties = lijst => lijst.map(naam).join(', ').replace(/, ([^,]*)$/, ' of $1');
  const zelfde = (a, b) => a.tonica === b.tonica && a.modus === b.modus;
  let luisteraar = null, terug = null, slot = null;

  const zeg = tekst => { if ($('gehoord').textContent !== tekst) $('gehoord').textContent = tekst; };
  const sluit = () => { $('uitslag').hidden = true; };

  function toonKeuzes(toonsoorten) {
    const nu = A.klinkend();
    const lijst = toonsoorten.filter(t => !zelfde(t, nu)).map(t => ({ tekst: naam(t), t }));
    if (terug && !zelfde(terug, nu) && !toonsoorten.some(t => zelfde(t, terug))) lijst.push({ tekst: 'Terug naar ' + naam(terug), t: terug });
    $('keuzes').replaceChildren(...lijst.map(({ tekst, t }) => {
      const b = Object.assign(document.createElement('button'), { type: 'button', textContent: tekst, className: 'klein' });
      b.addEventListener('click', () => { A.zetKlinkend(t.tonica, t.modus); sluit(); });
      return b;
    }));
  }

  function toonStand(aan) {
    const label = aan ? 'Stop met luisteren' : 'Luister mee';
    knop.classList.toggle('aan', aan);
    knop.setAttribute('aria-label', label);
    knop.title = label;
    $('uitslag').classList.toggle('luistert', aan);   // toont de golfvorm
    if (!aan) { luisteraar = null; slot?.release().catch(() => {}); slot = null; }
  }

  // Golfvorm van het geluid zelf: elke 50 ms een staafje, nieuwste rechts
  function tekenGolf(bron) {
    const doek = $('golf'), c = doek.getContext('2d'), STAP = 5, dpr = devicePixelRatio || 1;
    const staven = [];
    let data = null, vorige = 0;
    const beeld = nu => {
      if (luisteraar !== bron) return;
      requestAnimationFrame(beeld);
      const b = doek.clientWidth, h = doek.clientHeight;
      if (doek.width !== Math.round(b * dpr)) { doek.width = Math.round(b * dpr); doek.height = Math.round(h * dpr); }
      if (bron.analyse && nu - vorige >= 50) {
        const a = bron.analyse, n = Math.round(a.context.sampleRate * .05);
        data ??= new Float32Array(a.fftSize);
        a.getFloatTimeDomainData(data);
        let som = 0;
        for (let i = data.length - n; i < data.length; i++) som += data[i] * data[i];
        const db = 10 * Math.log10(som / n + 1e-9);
        staven.push(Math.max(0, Math.min(1, (db + 65) / 50)));      // -65 dB is stil, -15 dB vol
        vorige = nu;
      }
      const aantal = Math.floor(b / STAP);
      staven.splice(0, staven.length - aantal);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, b, h);
      c.fillStyle = '#f5dfb3';
      for (let i = 0; i < aantal; i++) {
        const v = staven[staven.length - aantal + i] || 0, hoog = Math.max(2, v * v * h);
        c.globalAlpha = .35 + .65 * i / aantal;
        c.fillRect(i * STAP + 1, (h - hoog) / 2, 3, hoog);
      }
    };
    requestAnimationFrame(beeld);
  }

  function bijUpdate(r) {
    const t = r.toonsoort;
    if (!r.klaar) {
      if (r.status === 'stil') return zeg('Geen geluid');
      if (!t) return zeg('Luistert…');
      return zeg('Mogelijk ' + opties(r.status === 'onzeker' ? [t, ...r.alternatieven] : [t]));
    }
    toonStand(false);
    if (r.status === 'gevonden') {
      const nu = A.klinkend();
      if (!zelfde(nu, t)) { terug = nu; A.zetKlinkend(t.tonica, t.modus); }
      zeg(`Gehoord: ${naam(t)}`);
      toonKeuzes(r.alternatieven);
    } else if (r.status === 'onzeker') {
      zeg('Niet zeker, mogelijk:');
      toonKeuzes([t, ...r.alternatieven]);
    } else zeg('Te weinig muziek gehoord');
  }

  function bijFout(f) {
    toonStand(false);
    zeg(f.code === 'geweigerd'
      ? 'Geen toegang tot de microfoon. Sta de microfoon toe in de browser en tik opnieuw op de microfoonknop.'
      : f.bericht);
  }

  function start() {
    terug = null;
    $('uitslag').hidden = false;
    zeg('Wacht op de microfoon…');
    toonKeuzes([]);
    toonStand(true);
    luisteraar = Toonsoort.maakLuisteraar({ modus: 'eenmalig', bijUpdate, bijFout });
    luisteraar.start();
    tekenGolf(luisteraar);
    // Scherm aan houden tijdens het luisteren, als de browser dat toestaat
    navigator.wakeLock?.request('screen').then(s => { if (luisteraar) slot = s; else s.release(); }).catch(() => {});
  }
  function stop() { luisteraar?.stop(); toonStand(false); sluit(); }

  knop.addEventListener('click', () => luisteraar ? stop() : start());
  // Zelf een toonsoort kiezen ruimt de oude uitslag op
  $('knop').addEventListener('pointerdown', () => { if (!luisteraar) sluit(); });
  addEventListener('pagehide', () => { if (luisteraar) stop(); });
})();
