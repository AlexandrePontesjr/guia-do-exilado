// Confere se o app está completo nos dois idiomas da interface (português e inglês). Uso: npm run check:i18n
// 1) as mesmas chaves nos dois dicionários, com os mesmos {parâmetros};
// 2) cada guia em português tem a versão em inglês com a mesma estrutura (capítulos, blocos, tabelas, buscas);
// 3) a campanha em inglês (public/data/en) cobre todos os passos e bônus;
// 4) todas as builds têm resumo em inglês.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(import.meta.dirname, '..');
let errors = 0;
const fail = (msg) => {
  errors++;
  console.log('ERRO: ' + msg);
};

/* 1) dicionários */
const dict = (file) => {
  const s = fs.readFileSync(path.join(root, 'src/app/core/i18n', file), 'utf8');
  const out = new Map();
  for (const m of s.matchAll(/^\s*'([^']+)':\s*(.*?),?\s*$/gm)) out.set(m[1], m[2]);
  return out;
};
const pt = dict('pt-BR.ts');
const en = dict('en.ts');
for (const k of pt.keys()) if (!en.has(k)) fail(`chave só em português: ${k}`);
for (const k of en.keys()) if (!pt.has(k)) fail(`chave só em inglês: ${k}`);
const params = (v) => [...v.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
for (const [k, v] of pt) if (en.has(k) && params(v) !== params(en.get(k))) fail(`parâmetros diferentes em ${k}: ${params(v)} x ${params(en.get(k))}`);
const accent = /[ãõçáéíóúâêôà]/i;
const loan = new Set(['app.name', 'set.hk.admin']);
for (const [k, v] of en) if (!loan.has(k) && accent.test(v)) fail(`texto com cara de português no inglês: ${k} = ${v.slice(0, 60)}`);
/* 1b) marcadores de termos do jogo: {g:chave:formas} e {n:Nome} (ver REGRAS 4) */
const termsSrc = fs.readFileSync(path.join(root, 'src/app/core/game-terms.ts'), 'utf8');
const termKeys = new Set([...termsSrc.matchAll(/^\s*'?([A-Za-z0-9_.]+)'?:\s*\{\s*en:/gm)].map((m) => m[1]));
const forms = new Set(['pl', 'f', 'l', 'u', 'o', 'um', 'do', 'no', 'ao', 'pelo']);
let itemNames = {};
try {
  const n = JSON.parse(fs.readFileSync(path.join(root, 'public/data/names-pt.json'), 'utf8'));
  itemNames = { ...n.items, ...n.uniques, ...n.bases };
} catch {
  /* sem o arquivo: não confere os {n:} */
}
for (const [name, d] of [['pt-BR', pt], ['en', en]])
  for (const [k, v] of d) {
    for (const m of v.matchAll(/\{g:([^:}]*)((?::[^:}]*)*)\}/g)) {
      if (!termKeys.has(m[1])) fail(`${name} ${k}: termo desconhecido {g:${m[1]}}`);
      for (const f of m[2].split(':').filter(Boolean)) if (!forms.has(f)) fail(`${name} ${k}: forma desconhecida "${f}" em {g:${m[1]}}`);
    }
    for (const m of v.matchAll(/\{n:([^}]+)\}/g)) if (Object.keys(itemNames).length && !itemNames[m[1]] && !/^(Altered Collarbone)$/.test(m[1])) console.log(`aviso: ${name} ${k}: {n:${m[1]}} sem nome em português (fica em inglês)`);
  }
console.log(`dicionários: ${pt.size} chaves em português, ${en.size} em inglês`);

/* 2) guias */
const load = async (f) => import(pathToFileURL(path.join(root, 'src/app/core/guides', f)).href);
const pairs = [
  ['craft-basico', 'CRAFT_BASICO'],
  ['defesas-resistencias', 'DEFESAS_RESISTENCIAS'],
  ['equipamentos-campanha', 'EQUIPAMENTOS_CAMPANHA'],
  ['regex-guia', 'REGEX_GUIA'],
];
for (const [file, name] of pairs) {
  const a = (await load(file + '.ts'))[name];
  const b = (await load(file + '.en.ts'))[name + '_EN'];
  if (!b) {
    fail(`guia sem versão em inglês: ${file}`);
    continue;
  }
  if (a.id !== b.id) fail(`${file}: id diferente`);
  if (a.chapters.length !== b.chapters.length) fail(`${file}: número de capítulos diferente`);
  a.chapters.forEach((c, i) => {
    const d = b.chapters[i];
    if (!d || c.id !== d.id) return fail(`${file}: capítulo ${i + 1} com id diferente`);
    if (c.blocks.length !== d.blocks.length) return fail(`${file}/${c.id}: número de blocos diferente`);
    c.blocks.forEach((x, j) => {
      const y = d.blocks[j];
      if (x.t !== y.t) return fail(`${file}/${c.id}: bloco ${j + 1} é ${x.t} em português e ${y.t} em inglês`);
      if (x.t === 'table' && (x.rows.length !== y.rows.length || x.head.length !== y.head.length)) fail(`${file}/${c.id}: tabela ${j + 1} com tamanho diferente`);
      if (x.t === 'code' && (x.pattern !== y.pattern || x.patternPt !== y.patternPt)) fail(`${file}/${c.id}: a busca do bloco ${j + 1} não pode mudar entre idiomas`);
      if (x.t === 'cur' && x.items.length !== y.items.length) fail(`${file}/${c.id}: lista de currencies ${j + 1} com tamanho diferente`);
      if (x.t === 'links' && x.items.map((i2) => i2.url).join() !== y.items.map((i2) => i2.url).join()) fail(`${file}/${c.id}: links diferentes`);
    });
  });
}
console.log(`guias: ${pairs.length} conferidos`);

/* 3) campanha em inglês */
const data = (f) => JSON.parse(fs.readFileSync(path.join(root, 'public/data', f), 'utf8'));
const guide = data('guide.json');
const guideEn = data('en/guide.json');
for (const act of guide.acts)
  for (const s of act.steps) {
    const t = guideEn[s.id];
    if (!t?.title) fail(`passo sem inglês: ${s.id}`);
    else if ((s.notes?.length ?? 0) !== (t.notes?.length ?? 0)) fail(`passo ${s.id}: número de notas diferente`);
  }
const bonuses = data('campaign-bonuses.json').bonuses;
const bonusesEn = data('en/campaign-bonuses.json');
if (bonuses.length !== bonusesEn.length) fail(`bônus: ${bonuses.length} em português e ${bonusesEn.length} em inglês`);
else
  bonuses.forEach((b, i) => {
    if (!bonusesEn[i].title || !bonusesEn[i].how) fail(`bônus ${i}: sem título/como em inglês`);
    if (b.warn && !bonusesEn[i].warn) fail(`bônus ${i}: aviso sem inglês`);
  });
console.log(`campanha: ${Object.keys(guideEn).length} passos e ${bonusesEn.length} bônus em inglês`);

/* 3b) craft: toda classe do índice tem nome nos dois idiomas */
const craftIndex = JSON.parse(fs.readFileSync(path.join(root, 'public/data/craft/index.json'), 'utf8'));
for (const c of craftIndex.classes) if (!pt.has('craft.class.' + c.slug) || !en.has('craft.class.' + c.slug)) fail(`craft: falta o nome da classe ${c.slug} (craft.class.${c.slug})`);

/* 4) builds */
for (const b of data('builds.json').builds) if (!b.summaryEn) fail(`build sem resumo em inglês: ${b.id}`);

console.log(errors ? `\n${errors} problema(s).` : '\nTudo certo nos dois idiomas.');
process.exit(errors ? 1 : 0);
