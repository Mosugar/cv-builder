// Builds the place suggestions from GeoNames (https://www.geonames.org, CC BY 4.0).
// Download into one folder: cities5000.zip (unzipped), admin1CodesASCII.txt and the French
// names from alternateNamesV2.zip, filtered with:
//   awk -F'\t' '$3=="fr"' alternateNamesV2.txt > fr.txt
// Run: node scripts/geonames.mjs <folder>
// Writes src/data/geo/<CC>.json (cities and regions of one country, largest first) and
// src/data/geo/world.json (large cities of every country), loaded only when needed. Each name
// comes with its French form when it differs ("Gent" / "Gand").
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
if (!dir) throw new Error('Usage: node scripts/geonames.mjs <folder>');
const out = 'src/data/geo';
const WORLD_MIN = 150_000;

const rows = (file) =>
  readFileSync(join(dir, file), 'utf8')
    .split('\n')
    .filter((l) => l && !l.startsWith('#'))
    .map((l) => l.split('\t'));

// French names, the preferred one first.
const french = new Map();
for (const [, id, lang, name, preferred, , colloquial, historic] of rows('fr.txt')) {
  if (lang !== 'fr' || colloquial === '1' || historic === '1') continue;
  if (!french.has(id) || preferred === '1') french.set(id, name);
}
const fr = (id, name) => {
  const f = (french.get(id) ?? '').replace(/^Région /, '');
  return f && f !== name ? f : '';
};

const admin1 = new Map();
for (const [code, name, , id] of rows('admin1CodesASCII.txt')) admin1.set(code, { name, fr: fr(id, name) });

const byCountry = new Map();
const world = [];
for (const r of rows('cities5000.txt')) {
  const [id, name, , , , , , , cc, , a1, , , , population] = r;
  const pop = Number(population);
  const city = { name, fr: fr(id, name), region: admin1.get(`${cc}.${a1}`), pop };
  if (!byCountry.has(cc)) byCountry.set(cc, []);
  byCountry.get(cc).push(city);
  if (pop >= WORLD_MIN) world.push({ ...city, cc });
}

if (existsSync(out)) for (const f of readdirSync(out)) rmSync(join(out, f));
mkdirSync(out, { recursive: true });
let total = 0;
for (const [cc, cities] of byCountry) {
  cities.sort((a, b) => b.pop - a.pop);
  const regions = [...new Map(cities.filter((c) => c.region).map((c) => [c.region.name, c.region])).values()];
  const index = new Map(regions.map((r, i) => [r.name, i]));
  const seen = new Set();
  const list = [];
  for (const c of cities) {
    const key = `${c.name}|${c.region?.name ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const entry = [c.name, c.region ? index.get(c.region.name) : -1];
    if (c.fr) entry.push(c.fr);
    list.push(entry);
  }
  const data = { r: regions.map((r) => r.name), c: list };
  if (regions.some((r) => r.fr)) data.rf = regions.map((r) => r.fr);
  const json = JSON.stringify(data);
  total += json.length;
  writeFileSync(join(out, `${cc}.json`), json);
}
world.sort((a, b) => b.pop - a.pop);
writeFileSync(join(out, 'world.json'), JSON.stringify(world.map((c) => (c.fr ? [c.name, c.cc, c.fr] : [c.name, c.cc]))));
console.log(`${byCountry.size} countries, ${(total / 1024).toFixed(0)} KB, ${world.length} large cities`);
