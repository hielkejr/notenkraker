// Schrijft de bestandslijst en het versienummer in sw.js. Draaien na elke wijziging: node maak-sw.mjs
// Met --controle verandert er niets en is de uitkomst een fout als sw.js achterloopt.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const map = new URL('./', import.meta.url);
const inMap = m => readdirSync(new URL(m + '/', map)).sort().map(b => `${m}/${b}`);
const lijst = ['index.html', 'manifest.webmanifest', ...inMap('css'), ...inMap('js'), ...inMap('pictogrammen')];
const hash = createHash('sha256');
for (const b of lijst) hash.update(b).update(readFileSync(new URL(b, map)));

const oud = readFileSync(new URL('sw.js', map), 'utf8');
const nieuw = oud
  .replace(/^const VERSIE = .*$/m, `const VERSIE = '${hash.digest('hex').slice(0, 12)}';`)
  .replace(/^const BESTANDEN = .*$/m, `const BESTANDEN = ${JSON.stringify(['./', ...lijst.slice(1)])};`);
if (process.argv.includes('--controle')) {
  if (oud !== nieuw) { console.error('sw.js loopt achter: draai node maak-sw.mjs'); process.exit(1); }
} else writeFileSync(new URL('sw.js', map), nieuw);
console.log(nieuw.match(/VERSIE = '(.*)'/)[1]);
