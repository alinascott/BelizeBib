// Lists entries in src/data/bibliography.json that are worth a second look. Changes nothing.
// Run with: npm run check:data   (add --strict to exit with an error when anything is found)
import { readFileSync } from 'node:fs';

const file = new URL('../src/data/bibliography.json', import.meta.url);
const { entries } = JSON.parse(readFileSync(file, 'utf8'));

const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const key = (s) => fold(s).replace(/[^a-z0-9]+/g, '');
const label = (e) => `${e.id} — “${e.title}”`;

function distance(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 99;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}

const checks = {
  'Contributor names written entirely in lowercase': entries.flatMap((e) =>
    (e.contributors || []).filter((c) => /[a-z]/.test(c.name) && c.name === c.name.toLowerCase()).map((c) => `${label(e)}: "${c.name}"`)),
  'Year field with no digits': entries.filter((e) => e.year_display && !/\d/.test(e.year_display))
    .map((e) => `${label(e)}: year_display "${e.year_display}"`),
  'Year field containing a note in parentheses': entries.filter((e) => /[()]/.test(e.year_display || ''))
    .map((e) => `${label(e)}: year_display "${e.year_display}"`),
  'Same title once accents and punctuation are removed': (() => {
    const by = new Map();
    for (const e of entries) { const k = key(e.title); if (k) (by.get(k) || by.set(k, []).get(k)).push(e); }
    return [...by.values()].filter((l) => l.length > 1).map((l) => l.map(label).join('  |  '));
  })(),
  'Nearly the same title (1–2 letters apart) by the same first contributor': (() => {
    const out = [];
    for (let i = 0; i < entries.length; i++) for (let j = i + 1; j < entries.length; j++) {
      const a = entries[i], b = entries[j];
      const ka = key(a.title), kb = key(b.title);
      if (ka === kb || ka.length < 8) continue;
      if (ka.replace(/\d+/g, '') === kb.replace(/\d+/g, '')) continue; // volumes and parts: "Vol. 1" vs "Vol. 2"
      if (fold(a.contributors?.[0]?.name) !== fold(b.contributors?.[0]?.name)) continue;
      if (distance(ka, kb) <= 2) out.push(`${label(a)}  |  ${label(b)}`);
    }
    return out;
  })(),
  // archival journal articles (editorials, indexes) are left out: their journal stands in for a publisher
  'No contributors and no publisher (books and documents)': entries.filter((e) => !(e.contributors || []).length && !e.publisher && !e.journal).map(label),
};

let found = 0;
for (const [name, list] of Object.entries(checks)) {
  console.log(`\n${name}: ${list.length}`);
  for (const line of list) console.log(`  - ${line}`);
  found += list.length;
}
console.log(`\n${found} item(s) to review across ${entries.length} entries.`);
if (process.argv.includes('--strict') && found) process.exit(1);
