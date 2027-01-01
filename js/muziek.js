// Muziektheorie, zonder afhankelijkheden (werkt ook in Node).
// Een toonsoort is {modus: 'majeur'|'mineur', kwint}, waarbij kwint het aantal
// voortekens is: positief = kruisen, negatief = mollen (-7 t/m 7).
globalThis.Muziek = (() => {
  const LETTERS = 'FCGDAEB';                       // volgorde van kwinten, en dus van de kruisen; mollen andersom
  const LADDER = 'CDEFGAB', HALF = [0, 2, 4, 5, 7, 9, 11];
  const mod = (a, b) => ((a % b) + b) % b;

  // Plaats op de kwintenlijn (C = 0) naar letter en verhoging (+1 = kruis, -1 = mol)
  const toon = i => ({ letter: LETTERS[mod(i + 1, 7)], teken: Math.floor((i + 1) / 7) });
  const naam = t => t.letter + (t.teken > 0 ? '#'.repeat(t.teken) : 'b'.repeat(-t.teken));
  const grondtoon = k => toon(k.kwint + (k.modus === 'mineur' ? 3 : 0));
  const toonsoortNaam = k => naam(grondtoon(k)) + ' ' + k.modus;

  // Gangbare spelling: hoogstens 6 kruisen of 5 mollen
  const gangbaar = kwint => { const p = mod(kwint, 12); return p <= 6 ? p : p - 12; };
  // Enharmonisch gelijke toonsoort (F# / Gb), of null als die meer dan 7 voortekens heeft
  const andereSpelling = k => {
    const kwint = k.kwint > 0 ? k.kwint - 12 : k.kwint + 12;
    return Math.abs(kwint) <= 7 ? { ...k, kwint } : null;
  };
  // De Bes-trompet noteert een grote secunde hoger dan het klinkt: twee kwinten verder
  const naarTrompet = k => ({ ...k, kwint: gangbaar(k.kwint + 2) });

  // Toonsoort bij een toonhoogteklasse (0 = C, 1 = C#/Db, ... 11 = B)
  const vanToonklasse = (klasse, modus) =>
    ({ modus, kwint: gangbaar(klasse * 7 - (modus === 'mineur' ? 3 : 0)) });
  const toonklasse = k => mod(HALF[LADDER.indexOf(grondtoon(k).letter)] + grondtoon(k).teken, 12);

  // Ventielen per genoteerde toon, van F#3 (midi 54) tot en met G6 (91)
  const GREPEN = ['123','13','23','12','1','2','', '123','13','23','12','1','2','', '23','12','1','2','',
    '12','1','2','','1','2','', '23','12','1','2','',
    '12','1','2','','1','2',''];
  const greep = midi => GREPEN[midi - 54];

  const voortekens = k => {
    const n = Math.abs(k.kwint);
    return k.kwint >= 0 ? [...LETTERS].slice(0, n).map(l => l + '#')
                        : [...LETTERS].reverse().slice(0, n).map(l => l + 'b');
  };

  // Alle noten van de toonsoort van de laagste gewone noot (F#3) tot en met de G boven hoge C (G6), zoals genoteerd
  // voor Bes-trompet. Met klinkend: dezelfde noten zoals ze klinken, een hele toon lager, met de greep van de Bes-trompet
  const LAAG = 54, HOOG = 91;
  // Bij harmonisch mineur is de zevende toon verhoogd, bij melodisch mineur (omhoog) de zesde en zevende
  const verhoogd = (k, soort, trap) => k.modus === 'mineur' && ((soort === 'harmonisch' && trap === 6) || (soort === 'melodisch' && trap >= 5));
  // Trappen van de pentatonische ladder naast de grondtoon, geteld vanaf 0
  const PENTA = { majeur: [1, 2, 4, 5], mineur: [2, 3, 4, 6] };
  const rol = (k, trap, hoger) => hoger ? 'verhoogd' : trap === 0 ? 'grondtoon' : PENTA[k.modus].includes(trap) ? 'penta' : '';
  // Plaats in de toonladder ten opzichte van majeur: in mineur b3, b6 en b7, of 6 en 7 als die verhoogd zijn
  const getal = (k, trap, hoger) => (k.modus === 'mineur' && [2, 5, 6].includes(trap) && !hoger ? 'b' : '') + (trap + 1);
  const noten = (k, soort = 'zuiver', klinkend = false) => {
    const lager = klinkend ? 2 : 0;
    const i0 = LADDER.indexOf(grondtoon(k).letter);
    const tekens = Object.fromEntries(voortekens(k).map(v => [v[0], v[1] === '#' ? 1 : -1]));
    const lijst = [];
    for (let stap = 23; stap <= 47; stap++) {      // E3 t/m A6, ruim genomen
      const letter = LADDER[stap % 7], trap = mod(stap - i0, 7), hoger = verhoogd(k, soort, trap);
      const teken = (tekens[letter] || 0) + (hoger ? 1 : 0), octaaf = Math.floor(stap / 7);
      const los = hoger ? ['herstel', 'kruis', 'dubbelkruis'][teken] : '';   // teken voor de noot zelf
      const midi = 12 * (octaaf + 1) + HALF[stap % 7] + teken;
      if (midi < LAAG - lager || midi > HOOG - lager) continue;
      lijst.push({ naam: naam({ letter, teken }), trap: getal(k, trap, hoger), teken, los, stap, octaaf, midi, greep: greep(midi + lager), rol: rol(k, trap, hoger) });
    }
    return lijst;
  };

  return { mod, naam, grondtoon, toonsoortNaam, gangbaar, andereSpelling, naarTrompet,
    vanToonklasse, toonklasse, greep, voortekens, noten };
})();
