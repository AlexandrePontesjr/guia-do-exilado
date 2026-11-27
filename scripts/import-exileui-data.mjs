/**
 * Converte os dados de áreas e gemas do Exile-UI (MIT, (c) 2022 Lailloken)
 * para o formato do Guia do Exilado. Os dados de origem, por sua vez,
 * derivam de Path of Building e poedb (ver NOTICE.md).
 *
 * Uso: node scripts/import-exileui-data.mjs "<pasta do Exile-UI>"
 */
import fs from 'node:fs';
import path from 'node:path';

const src = process.argv[2];
if (!src) {
  console.error('Informe a pasta do Exile-UI.');
  process.exit(1);
}
const outDir = path.resolve('public/data');
fs.mkdirSync(outDir, { recursive: true });

const areasRaw = JSON.parse(fs.readFileSync(path.join(src, 'data/english/[leveltracker] areas 2.json'), 'utf8'));
const gemsRaw = JSON.parse(fs.readFileSync(path.join(src, 'data/english/[leveltracker] gems 2.json'), 'utf8'));

// Nomes oficiais (em inglês, como aparecem no cliente) onde a fonte abrevia.
const NAME_OVERRIDES = {
  g1_1: 'The Riverbank',
  g1_4: 'The Grelwood',
  g1_5: 'The Red Vale',
  g1_6: 'The Grim Tangle',
  g1_7: 'Cemetery of the Eternals',
  g1_8: 'Mausoleum of the Praetor',
  g1_9: 'Tomb of the Consort',
  g1_10: 'Root Hollow',
  g1_11: 'Hunting Grounds',
  g1_14: 'Manor Ramparts',
  g2_3a: 'Halani Gates',
  g2_7: 'Titan Grotto',
  g2_12: 'The Dreadnought',
  g2_13: 'Trial of the Sekhemas',
  g3_10_airlock: 'Temple of Chaos',
  g4_8b: 'Arastas',
  g4_11_1b: 'Ngakanu',
};

const SMALL = new Set(['of', 'the', 'and', 'to', 'in']);
function titleCase(s) {
  return s
    .split(' ')
    .map((w, i) => (i > 0 && SMALL.has(w) ? w : w.replace(/^(\p{L})/u, (c) => c.toUpperCase())))
    .join(' ')
    .replace(/'S\b/g, "'s");
}

const ACT_IDS = [1, 2, 3, 4, 5, 6, 7, 8];
const areas = [];
areasRaw.forEach((list, i) => {
  for (const a of list) {
    const id = a.id.toLowerCase();
    if (id.startsWith('expeditionsubarea')) continue;
    const rec = a.recommendation ? a.recommendation.split('|').map((x) => parseFloat(x)) : null;
    areas.push({
      id,
      act: ACT_IDS[i],
      name: NAME_OVERRIDES[id] || titleCase(a.name.replace(/ \((blocked|hostile)\)$/, '')),
      town: /_town$/.test(id) || undefined,
      levelMin: rec ? rec[0] : undefined,
      levelMax: rec ? rec[1] : undefined,
    });
  }
});

const ATTR = { 1: 'str', 2: 'dex', 3: 'int', 4: 'none' };
const gems = [];
for (const [type, list] of Object.entries(gemsRaw)) {
  if (!['skill', 'spirit', 'support'].includes(type)) continue;
  for (const [name, val] of Object.entries(list)) {
    const [tier, attr] = Array.isArray(val) ? val : [0, 4];
    gems.push({ name, type, tier, attr: ATTR[attr] || 'none' });
  }
}
gems.sort((a, b) => a.name.localeCompare(b.name));

const header = {
  _source: 'Derivado do Exile-UI (MIT, (c) 2022 Lailloken) — dados originais de Path of Building e poedb.',
};
fs.writeFileSync(path.join(outDir, 'areas.json'), JSON.stringify({ ...header, areas }, null, 1));
fs.writeFileSync(path.join(outDir, 'gems.json'), JSON.stringify({ ...header, gems }, null, 1));
console.log(`areas: ${areas.length}, gems: ${gems.length}`);
