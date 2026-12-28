// Muziektheorie, zonder afhankelijkheden (werkt ook in Node).
// Een toonsoort is {modus: 'majeur'|'mineur', kwint}, waarbij kwint het aantal
// voortekens is: positief = kruisen, negatief = mollen (-7 t/m 7).
globalThis.Muziek = (() => {
  const LETTERS = 'FCGDAEB';                       // volgorde van kwinten
  const LADDER = 'CDEFGAB', HALF = [0, 2, 4, 5, 7, 9, 11];
  const KRUISEN = ['F', 'C', 'G', 'D', 'A', 'E', 'B'];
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
  const naarKlinkend = k => ({ ...k, kwint: gangbaar(k.kwint - 2) });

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
    return k.kwint >= 0 ? KRUISEN.slice(0, n).map(l => l + '#')
                        : [...KRUISEN].reverse().slice(0, n).map(l => l + 'b');
  };

  // Alle noten van de toonsoort van de laagste gewone noot (F#3) tot en met de G boven hoge C (G6), zoals genoteerd
  const LAAG = 54, HOOG = 91;
  const noten = k => {
    const i0 = LADDER.indexOf(grondtoon(k).letter);
    const tekens = Object.fromEntries(voortekens(k).map(v => [v[0], v[1] === '#' ? 1 : -1]));
    const lijst = [];
    for (let stap = 24; stap <= 47; stap++) {      // F3 t/m A6, ruim genomen
      const letter = LADDER[stap % 7], teken = tekens[letter] || 0, octaaf = Math.floor(stap / 7);
      const midi = 12 * (octaaf + 1) + HALF[stap % 7] + teken;
      if (midi < LAAG || midi > HOOG) continue;
      lijst.push({ naam: naam({ letter, teken }), stap, octaaf, midi, greep: greep(midi),
        rol: { 0: 'grondtoon', 2: 'terts', 4: 'kwint' }[mod(stap - i0, 7)] || '' });
    }
    return lijst;
  };

  return { mod, naam, grondtoon, toonsoortNaam, gangbaar, andereSpelling, naarTrompet, naarKlinkend,
    vanToonklasse, toonklasse, greep, voortekens, noten };
})();
