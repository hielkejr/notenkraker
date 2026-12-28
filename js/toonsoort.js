/*
 * toonsoort.js: herkent de klinkende toonsoort (majeur of mineur) via de microfoon.
 *
 * Los script zonder afhankelijkheden. Alles gebeurt op het apparaat zelf:
 * er wordt niets opgenomen, bewaard of verstuurd.
 *
 *   const l = Toonsoort.maakLuisteraar({ modus: "live", bijUpdate, bijFout });
 *   knop.onclick = () => l.start();   // altijd vanuit een klik
 *   l.stop();
 *
 * Laad ook toonsoort-model.js, het neurale netwerk, voor de beste herkenning.
 * Zie LEESMIJ.md voor het volledige contract.
 */
(function (root, maak) {
  const api = maak();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Toonsoort = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const NAMEN = {
    majeur: ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"],
    mineur: ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "G#", "A", "Bb", "B"],
  };

  // Hoe zwaar elke toon weegt binnen een toonsoort, gerekend vanaf de tonica.
  // Mengsel (70/30) van twee gepubliceerde profielen, elk eerst genormaliseerd:
  // Albrecht & Shanahan (2013) en Temperley-Kostka-Payne.
  const PROFIELEN = [
    {
      gewicht: 0.7,
      majeur: [0.238, 0.006, 0.111, 0.006, 0.137, 0.094, 0.016, 0.214, 0.009, 0.08, 0.008, 0.081],
      mineur: [0.22, 0.006, 0.104, 0.123, 0.019, 0.103, 0.012, 0.214, 0.062, 0.022, 0.061, 0.052],
    },
    {
      gewicht: 0.3,
      majeur: [0.748, 0.06, 0.488, 0.082, 0.67, 0.46, 0.096, 0.715, 0.104, 0.366, 0.057, 0.4],
      mineur: [0.712, 0.084, 0.474, 0.618, 0.049, 0.46, 0.105, 0.747, 0.404, 0.067, 0.133, 0.33],
    },
  ];

  const STANDAARD = {
    minHz: 100, // telefoonmicrofoons horen daaronder weinig
    maxHz: 1500,
    maxPieken: 40,
    boventonen: 4,
    boventoonAfname: 0.8,
    compressie: 0.6,
    stilteDrempel: 0.0008, // RMS; daaronder telt het als stilte

    scherpte: 12, // zo gekozen dat 'zekerheid' ongeveer de kans op goed is
    minCorrelatie: 0.7, // lager: waarschijnlijk geen muziek met een toonsoort
    minZekerheid: 0.5, // live: vanaf hier heet het "gevonden"
    minSeconden: 5, // eerder geen uitspraak

    // eenmalig luisteren
    kiesZekerheid: 0.75, // pas hiermee "gevonden", anders "onzeker" met de opties
    klaarZekerheid: 0.9, // zo zeker (twee keer op rij) om eerder te stoppen
    klaarNaMin: 8,
    klaarNaMax: 30, // bij twijfel zo lang doorluisteren
    netwerkGewicht: 0.25, // hoe zwaar de profielen meetellen naast het netwerk
    opgevenNa: 60, // seconden in totaal, stilte meegerekend

    // live luisteren
    geheugen: 5, // seconden muziek die meetellen
    traagheid: 3, // hoger: rustiger, maar later bij een modulatie
    wisselKans: 0.01, // per seconde
    wisselZekerheid: 0.8, // zo zeker voordat een nieuwe toonsoort wordt gemeld
    stilteReset: 4, // na zoveel seconden stilte begint het opnieuw
  };

  function toonsoort(index) {
    const modus = index < 12 ? "majeur" : "mineur";
    const tonica = index % 12;
    return { tonica, modus, naam: NAMEN[modus][tonica] + " " + modus };
  }

  // ---------- FFT ----------

  /** Machtsspectrum-FFT voor een vaste lengte (macht van 2). */
  function maakFFT(n) {
    const cos = new Float64Array(n / 2);
    const sin = new Float64Array(n / 2);
    for (let i = 0; i < n / 2; i++) {
      cos[i] = Math.cos((2 * Math.PI * i) / n);
      sin[i] = Math.sin((2 * Math.PI * i) / n);
    }
    const venster = new Float64Array(n);
    for (let i = 0; i < n; i++) venster[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n);
    const bits = Math.log2(n);
    const omgekeerd = new Uint32Array(n);
    for (let i = 0; i < n; i++) omgekeerd[i] = (omgekeerd[i >> 1] >> 1) | ((i & 1) << (bits - 1));
    const re = new Float64Array(n);
    const im = new Float64Array(n);
    const mag = new Float64Array(n / 2);

    return function (signaal) {
      for (let i = 0; i < n; i++) {
        re[omgekeerd[i]] = signaal[i] * venster[i];
        im[i] = 0;
      }
      for (let len = 2; len <= n; len <<= 1) {
        const half = len >> 1;
        const stap = n / len;
        for (let i = 0; i < n; i += len) {
          for (let j = 0, k = 0; j < half; j++, k += stap) {
            const a = i + j;
            const b = a + half;
            const tr = re[b] * cos[k] + im[b] * sin[k];
            const ti = im[b] * cos[k] - re[b] * sin[k];
            re[b] = re[a] - tr;
            im[b] = im[a] - ti;
            re[a] += tr;
            im[a] += ti;
          }
        }
      }
      for (let i = 0; i < n / 2; i++) mag[i] = Math.sqrt(re[i] * re[i] + im[i] * im[i]);
      return mag;
    };
  }

  function opEenGebracht(v) {
    let s = 0;
    for (let i = 0; i < v.length; i++) s += v[i];
    if (s > 0) for (let i = 0; i < v.length; i++) v[i] /= s;
    return v;
  }

  // ---------- Van geluid naar twaalf toonhoogten ----------

  /** Zet stukjes geluid om in een chroma: hoe sterk elk van de 12 tonen klinkt. */
  function maakChroma(sampleRate, n, opties) {
    const o = Object.assign({}, STANDAARD, opties);
    const fft = maakFFT(n);
    const hzPerBin = sampleRate / n;
    const van = Math.max(2, Math.floor(o.minHz / hzPerBin));
    const tot = Math.min(n / 2 - 2, Math.ceil(o.maxHz / hzPerBin));
    let stemX = 0; // lopende schatting van de stemming (A = 440 of net anders)
    let stemY = 0;

    return function (signaal) {
      let som = 0;
      for (let i = 0; i < n; i++) som += signaal[i] * signaal[i];
      const rms = Math.sqrt(som / n);
      if (rms < o.stilteDrempel) return { rms, chroma: null };

      const mag = fft(signaal);
      let pieken = [];
      for (let i = van; i <= tot; i++) {
        const m = mag[i];
        if (m > mag[i - 1] && m >= mag[i + 1] && m > mag[i - 2] && m > mag[i + 2]) {
          const a = Math.log(mag[i - 1] + 1e-12);
          const b = Math.log(m + 1e-12);
          const c = Math.log(mag[i + 1] + 1e-12);
          const d = (0.5 * (a - c)) / (a - 2 * b + c || 1);
          pieken.push({ hz: (i + d) * hzPerBin, m });
        }
      }
      pieken.sort((x, y) => y.m - x.m);
      pieken = pieken.slice(0, o.maxPieken);
      if (!pieken.length) return { rms, chroma: null };
      const top = pieken[0].m;

      stemX *= 0.99;
      stemY *= 0.99;
      for (const p of pieken) {
        p.w = Math.pow(p.m / top, o.compressie);
        p.toon = 12 * Math.log2(p.hz / 440) + 69;
        const hoek = 2 * Math.PI * p.toon;
        stemX += p.w * Math.cos(hoek);
        stemY += p.w * Math.sin(hoek);
      }
      const afwijking = Math.atan2(stemY, stemX) / (2 * Math.PI);

      const chroma = new Float64Array(12);
      for (const p of pieken) {
        // Een piek kan ook een boventoon zijn van een lagere noot.
        let w = p.w;
        for (let h = 1; h <= o.boventonen; h++) {
          const t = p.toon - 12 * Math.log2(h) - afwijking;
          const r = Math.round(t);
          const c = Math.cos((t - r) * Math.PI);
          chroma[((r % 12) + 12) % 12] += w * c * c;
          w *= o.boventoonAfname;
        }
      }
      return { rms, chroma: opEenGebracht(chroma) };
    };
  }

  // ---------- Van toonhoogten naar toonsoort ----------

  function normaliseer(v) {
    const g = v.reduce((a, b) => a + b, 0) / v.length;
    const u = v.map((x) => x - g);
    const l = Math.sqrt(u.reduce((a, b) => a + b * b, 0)) || 1;
    return u.map((x) => x / l);
  }
  const SJABLONEN = [];
  for (const modus of ["majeur", "mineur"]) {
    const p = new Array(12).fill(0);
    for (const bron of PROFIELEN) normaliseer(bron[modus]).forEach((x, i) => (p[i] += bron.gewicht * x));
    const q = normaliseer(p);
    for (let t = 0; t < 12; t++) SJABLONEN.push(q.map((_, i) => q[(i - t + 12) % 12]));
  }

  /** Correlatie van een chroma met alle 24 toonsoorten (0-11 majeur, 12-23 mineur). */
  function scores(chroma) {
    const c = normaliseer(Array.from(chroma));
    return SJABLONEN.map((s) => s.reduce((a, x, i) => a + x * c[i], 0));
  }

  /** Zet scores om in kansen die samen 1 zijn. */
  function kansen(z, scherpte) {
    const top = Math.max(...z);
    return opEenGebracht(z.map((x) => Math.exp(scherpte * (x - top))));
  }

  // ---------- Neuraal netwerk (toonsoort-model.js) ----------

  const NET_RATE = 44100;
  const NET_N = 8192;
  const NET_HOP = 0.2; // seconden tussen twee beeldjes

  /**
   * Eén beeldje voor het netwerk: 105 smalle toonbanden van 65 tot 2100 Hz.
   * Het netwerk verwacht 44,1 kHz; andere samplefrequenties worden omgerekend.
   */
  function maakBanden(sampleRate) {
    const fft = maakFFT(NET_N);
    const hz = NET_RATE / NET_N;
    const midden = [];
    for (let i = Math.floor(24 * Math.log2(65 / 440)); ; i++) {
      const f = 440 * Math.pow(2, i / 24);
      if (f > 2100) break;
      if (f < 65) continue;
      const bin = Math.round(f / hz);
      if (midden[midden.length - 1] !== bin) midden.push(bin);
    }
    const filters = [];
    for (let i = 0; i + 2 < midden.length; i++) {
      const van = midden[i];
      const top = midden[i + 1];
      const tot = midden[i + 2];
      const w = [];
      for (let b = van; b < tot; b++) w.push(b < top ? (b - van) / (top - van) : (tot - b) / (tot - top));
      filters.push({ van, w: opEenGebracht(w) });
    }
    const stap = sampleRate / NET_RATE;
    const stuk = new Float32Array(NET_N);

    /** Neemt het nieuwste geluid uit `signaal`. */
    return function (signaal) {
      const begin = signaal.length - 2 - Math.ceil((NET_N - 1) * stap);
      let som = 0;
      for (let i = 0; i < NET_N; i++) {
        const x = Math.max(0, begin) + i * stap;
        const k = Math.floor(x);
        const f = x - k;
        const v = (signaal[k] || 0) * (1 - f) + (signaal[k + 1] || 0) * f;
        stuk[i] = v;
        som += v * v;
      }
      const mag = fft(stuk);
      const banden = new Float32Array(filters.length);
      filters.forEach((f, i) => {
        let t = 0;
        for (let j = 0; j < f.w.length; j++) t += f.w[j] * mag[f.van + j];
        banden[i] = t;
      });
      return { banden, energie: som / NET_N };
    };
  }

  /** Pakt de gewichten uit. Geeft een functie die van beeldjes 24 log-kansen maakt. */
  function maakNetwerk(model) {
    const ruw = atob(model.gewichten);
    const bytes = new Uint8Array(ruw.length);
    for (let i = 0; i < ruw.length; i++) bytes[i] = ruw.charCodeAt(i);
    const lagen = model.lagen.map((l) => {
      if (l === "pool") return l;
      const n = l.in * l.k * l.k;
      const bias = new Float32Array(bytes.buffer, l.pos, l.uit);
      const schaal = new Float32Array(bytes.buffer, l.pos + 4 * l.uit, l.uit);
      const klein = new Int8Array(bytes.buffer, l.pos + 8 * l.uit, l.uit * n);
      const w = new Float32Array(l.uit * n);
      for (let i = 0; i < w.length; i++) w[i] = klein[i] * schaal[(i / n) | 0];
      return { uit: l.uit, in: l.in, k: l.k, bias, w };
    });

    // Eén uitvoerkanaal van een convolutie met ELU, met nullen langs de rand.
    function kanaal(l, x, h, b, y, u) {
      const p = l.k >> 1;
      const bb = b + 2 * p;
      const kk = l.k * l.k;
      const uit = y.subarray(u * h * b, (u + 1) * h * b);
      uit.fill(l.bias[u]);
      for (let c = 0; c < l.in; c++) {
        const w = l.w.subarray((u * l.in + c) * kk, (u * l.in + c + 1) * kk);
        const basis = c * (h + 2 * p) * bb;
        if (l.k === 3) {
          const [a0, a1, a2, a3, a4, a5, a6, a7, a8] = w;
          for (let r = 0; r < h; r++) {
            const r0 = basis + r * bb;
            const r1 = r0 + bb;
            const r2 = r1 + bb;
            const o = r * b;
            for (let j = 0; j < b; j++) {
              uit[o + j] +=
                a0 * x[r0 + j] + a1 * x[r0 + j + 1] + a2 * x[r0 + j + 2] +
                a3 * x[r1 + j] + a4 * x[r1 + j + 1] + a5 * x[r1 + j + 2] +
                a6 * x[r2 + j] + a7 * x[r2 + j + 1] + a8 * x[r2 + j + 2];
            }
          }
        } else {
          for (let q = 0; q < kk; q++) {
            const g = w[q];
            const van = basis + ((q / l.k) | 0) * bb + (q % l.k);
            for (let r = 0; r < h; r++) {
              const o = r * b;
              const i = van + r * bb;
              for (let j = 0; j < b; j++) uit[o + j] += g * x[i + j];
            }
          }
        }
      }
      for (let i = 0; i < uit.length; i++) if (uit[i] < 0) uit[i] = Math.exp(uit[i]) - 1;
    }

    function metRand(x, c, h, b, p) {
      if (!p) return x;
      const bb = b + 2 * p;
      const uit = new Float32Array(c * (h + 2 * p) * bb);
      for (let i = 0; i < c; i++)
        for (let r = 0; r < h; r++)
          uit.set(x.subarray((i * h + r) * b, (i * h + r + 1) * b), (i * (h + 2 * p) + r + p) * bb + p);
      return uit;
    }

    function poel(x, c, h, b) {
      const h2 = h >> 1;
      const b2 = b >> 1;
      const uit = new Float32Array(c * h2 * b2);
      for (let i = 0; i < c; i++)
        for (let r = 0; r < h2; r++)
          for (let j = 0; j < b2; j++) {
            const o = (i * h + 2 * r) * b + 2 * j;
            uit[(i * h2 + r) * b2 + j] = Math.max(x[o], x[o + 1], x[o + b], x[o + b + 1]);
          }
      return uit;
    }

    /**
     * beeldjes: lijst van { banden, energie }. `pauze` wordt tussendoor afgewacht,
     * zodat de pagina soepel blijft; geeft die false, dan stopt de berekening (null).
     */
    return async function (beeldjes, pauze) {
      let h = beeldjes.length;
      let b = beeldjes[0].banden.length;
      // Zelfde geluidssterkte als bij het trainen
      const rms = Math.sqrt(beeldjes.reduce((s, f) => s + f.energie, 0) / h);
      const sterk = 0.1 / (rms + 1e-9);
      let x = new Float32Array(h * b);
      beeldjes.forEach((f, i) => f.banden.forEach((v, j) => (x[i * b + j] = Math.log10(v * sterk + 1))));
      let c = 1;
      for (const l of lagen) {
        if (l === "pool") {
          x = poel(x, c, h, b);
          h >>= 1;
          b >>= 1;
          continue;
        }
        const in_ = metRand(x, c, h, b, l.k >> 1);
        const y = new Float32Array(l.uit * h * b);
        for (let u = 0; u < l.uit; u++) {
          kanaal(l, in_, h, b, y, u);
          if (pauze && (await pauze()) === false) return null;
        }
        x = y;
        c = l.uit;
      }
      // Het netwerk telt vanaf A; hier begint alles bij C.
      const uit = new Array(24);
      for (let i = 0; i < 24; i++) {
        let s = 0;
        for (let j = 0; j < h * b; j++) s += x[i * h * b + j];
        uit[(i < 12 ? 0 : 12) + ((i + 9) % 12)] = s / (h * b);
      }
      return uit;
    };
  }

  /**
   * Houdt de chroma's bij en beslist welke toonsoort klinkt.
   * voeg(chroma | null, seconden) geeft de huidige stand terug.
   * Met een netwerk (alleen eenmalig) beslist hij pas na een uitkomst via zetNetwerk().
   */
  function maakBeslisser(modus, opties, metNetwerk) {
    const o = Object.assign({}, STANDAARD, opties);
    const live = modus === "live";
    metNetwerk = metNetwerk && !live;
    let som, geloof, gehoord, stil, huidig;
    let totaal = 0;
    let net = null; // laatste uitkomst van het netwerk
    let vorigeBeste = -1;
    let uitslag = null;

    function begin() {
      som = new Float64Array(12);
      geloof = new Array(24).fill(1 / 24);
      gehoord = 0;
      stil = 0;
      huidig = -1;
    }
    begin();

    function stand(status, extra) {
      const volgorde = geloof.map((_, i) => i).sort((a, b) => geloof[b] - geloof[a]);
      const gekozen = huidig >= 0 ? huidig : volgorde[0];
      const toon = huidig >= 0 || status === "gevonden" || status === "onzeker";
      return Object.assign(
        {
          status,
          toonsoort: toon ? toonsoort(gekozen) : null,
          zekerheid: toon ? geloof[gekozen] : 0,
          alternatieven: toon
            ? volgorde.filter((i) => i !== gekozen && geloof[i] >= 0.05).slice(0, 2).map(toonsoort)
            : [],
          klaar: false,
          gewijzigd: false,
        },
        extra
      );
    }

    function voeg(chroma, seconden) {
      totaal += seconden;
      if (!chroma) {
        stil += seconden;
        if (live && stil >= o.stilteReset && gehoord > 0) begin();
        // Muziek al voorbij: geef wat er tot dan toe gehoord is.
        if (!live && totaal >= o.opgevenNa && uitslag) return Object.assign({}, uitslag, { klaar: true });
        return stand(stil >= 1.5 || gehoord === 0 ? "stil" : huidig >= 0 ? "gevonden" : "luistert", {
          klaar: !live && totaal >= o.opgevenNa,
        });
      }
      stil = 0;
      gehoord += seconden;
      const houd = live ? Math.exp(-seconden / o.geheugen) : 1;
      for (let i = 0; i < 12; i++) som[i] = som[i] * houd + chroma[i] * seconden;

      const z = scores(som);
      const nu = kansen(z, o.scherpte);
      if (live && gehoord > o.minSeconden) {
        // Verborgen Markov-model: een toonsoort blijft meestal nog even dezelfde.
        const wissel = o.wisselKans * seconden;
        geloof = opEenGebracht(
          geloof.map((g, i) => (g * (1 - wissel) + wissel / 24) * Math.pow(nu[i] + 1e-6, seconden / o.traagheid))
        );
      } else {
        geloof = nu;
      }

      const muziek = Math.max(...z) >= o.minCorrelatie;
      if (gehoord < o.minSeconden) return stand("luistert");

      const beste = geloof.indexOf(Math.max(...geloof));
      if (!live) return metNetwerk ? standNetwerk() : beslis(beste, muziek);

      let gewijzigd = false;
      if (muziek && beste !== huidig && geloof[beste] >= (huidig < 0 ? o.minZekerheid : o.wisselZekerheid)) {
        gewijzigd = huidig >= 0;
        huidig = beste;
      }
      return stand(huidig >= 0 ? "gevonden" : "onzeker", { gewijzigd });
    }

    // Eenmalig: pas kiezen als het vrij zeker is, anders doorluisteren of de opties geven.
    function beslis(beste, muziek) {
      const p = geloof[beste];
      const vast = muziek && p >= o.klaarZekerheid && (!metNetwerk || beste === vorigeBeste);
      vorigeBeste = beste;
      return stand(muziek && p >= o.kiesZekerheid ? "gevonden" : "onzeker", {
        klaar: gehoord >= o.klaarNaMax || (gehoord >= o.klaarNaMin && vast),
      });
    }

    // Zolang er geen nieuwe uitkomst van het netwerk is, blijft de vorige stand staan.
    function standNetwerk() {
      if (!uitslag) return stand("luistert");
      const r = Object.assign({}, uitslag);
      if (net) geloof = net;
      return r;
    }

    /** Verwerkt een uitkomst van het netwerk over `seconden` muziek. */
    function zetNetwerk(uitkomst, seconden) {
      const z = scores(som);
      net = kansen(
        uitkomst.map((x, i) => x + o.netwerkGewicht * o.scherpte * z[i]),
        1
      );
      geloof = net;
      const eerder = gehoord;
      gehoord = seconden; // beslis over de muziek die echt is doorgerekend
      uitslag = beslis(net.indexOf(Math.max(...net)), Math.max(...z) >= o.minCorrelatie);
      gehoord = eerder;
      return uitslag;
    }

    return { voeg, zetNetwerk, begin };
  }

  // ---------- Microfoon ----------

  const FOUTEN = {
    NotAllowedError: ["geweigerd", "De microfoon mag hier niet worden gebruikt. Sta hem toe in de browser en probeer het opnieuw."],
    SecurityError: ["geweigerd", "De microfoon mag hier niet worden gebruikt. Sta hem toe in de browser en probeer het opnieuw."],
    NotFoundError: ["geen-microfoon", "Er is geen microfoon gevonden."],
    NotReadableError: ["bezet", "De microfoon is niet bereikbaar. Misschien gebruikt een andere app hem."],
    AbortError: ["bezet", "De microfoon is niet bereikbaar. Misschien gebruikt een andere app hem."],
    NietOndersteund: ["niet-ondersteund", "Deze browser kan hier niet meeluisteren via de microfoon."],
  };

  function kanLuisteren() {
    return (
      typeof navigator !== "undefined" &&
      !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) &&
      !!(globalThis.AudioContext || globalThis.webkitAudioContext)
    );
  }

  // Uitpakken hoeft maar één keer. Zonder toonsoort-model.js werkt alles nog, maar minder goed.
  let hetNetwerk = null;
  function geefNetwerk() {
    if (!hetNetwerk && globalThis.ToonsoortModel) hetNetwerk = maakNetwerk(globalThis.ToonsoortModel);
    return hetNetwerk;
  }

  /**
   * Luistert via de microfoon. Zie LEESMIJ.md.
   * @param {{modus?: "eenmalig"|"live", bijUpdate?: Function, bijFout?: Function, opties?: object}} instellingen
   */
  function maakLuisteraar(instellingen) {
    const { modus = "eenmalig", bijUpdate = () => {}, bijFout = () => {}, opties } = instellingen || {};
    let beurt = 0; // telt start/stop, zodat een oude start niets meer doet
    let sessie = null;

    function ruimOp(s) {
      clearInterval(s.klok);
      if (s.stroom) s.stroom.getTracks().forEach((t) => t.stop());
      if (s.bron) s.bron.disconnect();
      if (s.context && s.context.state !== "closed") s.context.close().catch(() => {});
    }

    function stop() {
      beurt++;
      if (sessie) ruimOp(sessie);
      sessie = null;
    }

    function meldFout(e) {
      const [code, bericht] = FOUTEN[e && e.name] || ["onbekend", "Meeluisteren lukte niet."];
      bijFout({ code, bericht });
    }

    /** Roep dit direct vanuit een klik aan. Geeft true als het luisteren begonnen is. */
    async function start() {
      stop();
      const dezeBeurt = beurt;
      const s = {};
      sessie = s;
      try {
        if (!kanLuisteren()) throw { name: "NietOndersteund" };
        // De context nu maken, nog binnen de klik; anders kan hij gepauzeerd blijven.
        // Geen eigen samplefrequentie opgeven: dat geeft fouten in oudere Firefox-versies.
        s.context = new (globalThis.AudioContext || globalThis.webkitAudioContext)();
        const hervat = s.context.resume().catch(() => {});
        // Spraakfilters uit: die drukken muziek juist weg.
        s.stroom = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        });
        if (dezeBeurt !== beurt) return ruimOp(s), false;
        await hervat;
        if (dezeBeurt !== beurt) return ruimOp(s), false;

        s.bron = s.context.createMediaStreamSource(s.stroom);
        const analyse = s.context.createAnalyser();
        // Ongeveer een derde seconde geluid per meting, bij elke samplefrequentie.
        const rate = s.context.sampleRate;
        const n = Math.min(32768, Math.max(4096, 2 ** Math.round(Math.log2(rate * 0.34))));
        analyse.fftSize = n;
        s.bron.connect(analyse); // niet naar de luidspreker
        s.analyse = analyse;

        s.stroom.getAudioTracks()[0].addEventListener("ended", () => {
          if (sessie !== s) return;
          stop();
          meldFout({ name: "AbortError" });
        });

        const signaal = new Float32Array(n);
        const naarChroma = maakChroma(rate, n, opties);
        const o = Object.assign({}, STANDAARD, opties);
        const netwerk = modus !== "live" && geefNetwerk();
        const naarBanden = netwerk && maakBanden(rate);
        const beeldjes = [];
        const maxBeeldjes = Math.round(o.klaarNaMax / NET_HOP);
        let gerekendTot = 0;
        let bezig = false;
        const beslisser = maakBeslisser(modus, opties, !!netwerk);

        // Rekent in stukjes van enkele milliseconden, zodat de pagina soepel blijft.
        async function reken() {
          bezig = true;
          const deel = beeldjes.slice(0, maxBeeldjes);
          gerekendTot = deel.length;
          let sinds = performance.now();
          const uitkomst = await netwerk(deel, async () => {
            if (performance.now() - sinds > 8) {
              await new Promise((klaar) => setTimeout(klaar, 0));
              sinds = performance.now();
            }
            return sessie === s;
          });
          bezig = false;
          if (uitkomst && sessie === s) meld(beslisser.zetNetwerk(uitkomst, deel.length * NET_HOP), s.niveau || 0);
        }
        function meld(r, niveau) {
          r = Object.assign({}, r, { niveau });
          if (r.klaar) stop();
          bijUpdate(r);
        }
        let vorige = s.context.currentTime;
        s.klok = setInterval(() => {
          // Pagina in de achtergrond of scherm uit: wacht tot er weer geluid komt.
          if (s.context.state !== "running") return void s.context.resume().catch(() => {});
          const nu = s.context.currentTime;
          const verstreken = nu - vorige;
          if (verstreken < NET_HOP) return;
          vorige = verstreken > 1 ? nu : vorige + NET_HOP * Math.floor(verstreken / NET_HOP);
          analyse.getFloatTimeDomainData(signaal);
          const { rms, chroma } = naarChroma(signaal);
          // -60 dB tot 0 dB, netjes verdeeld voor een metertje
          s.niveau = Math.max(0, Math.min(1, 1 + Math.log10(rms + 1e-9) / 3));
          const r = beslisser.voeg(chroma, Math.min(verstreken, 0.5));
          if (netwerk && chroma && beeldjes.length < maxBeeldjes) beeldjes.push(naarBanden(signaal));
          meld(r, s.niveau);
          if (!netwerk || sessie !== s || bezig) return;
          const nieuw = (beeldjes.length - gerekendTot) * NET_HOP;
          const genoeg = beeldjes.length * NET_HOP >= o.klaarNaMin - 2;
          if ((genoeg && nieuw >= 2) || (nieuw > 0 && beeldjes.length === maxBeeldjes)) reken().catch(() => {});
        }, 50);
        return true;
      } catch (e) {
        if (dezeBeurt !== beurt) return ruimOp(s), false;
        stop();
        meldFout(e);
        return false;
      }
    }

    return {
      start,
      stop,
      /** De AnalyserNode tijdens het luisteren (anders null), bijvoorbeeld om een golfvorm te tekenen. */
      get analyse() {
        return (sessie && sessie.analyse) || null;
      },
      get actief() {
        return !!sessie;
      },
    };
  }

  return { maakLuisteraar, kanLuisteren, toonsoort, maakChroma, maakBanden, maakNetwerk, maakBeslisser, scores, kansen, STANDAARD };
});
