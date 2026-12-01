// Acrescenta em public/data/map-mods.json o texto em português de cada modificador de waystone (campo "ptPatterns"),
// usado pela busca de waystones quando o Idioma do jogo é Português. Uso: node scripts/import-map-mods-pt.mjs
// Fonte: lista de modificadores do site de trade (br.pathofexile.com e www.pathofexile.com). Os ids são os mesmos nos dois
// idiomas, então ligamos o texto em inglês do Exile-UI ao texto em inglês do trade e pegamos o português do mesmo id.
// Rode de novo ao trocar de liga/patch. Mods que não acharmos ficam sem ptPatterns (sem token em português).
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const file = path.join(root, 'public/data/map-mods.json');
const UA = { 'User-Agent': 'GuiaDoExilado-import (dados abertos)' };

const get = async (host) => {
  const r = await fetch(`https://${host}/api/trade2/data/stats`, { headers: UA });
  if (!r.ok) throw new Error(`${host}: HTTP ${r.status}`);
  return (await r.json()).result;
};

const flat = (groups) => new Map(groups.flatMap((g) => g.entries.map((e) => [e.id, e.text])));
const norm = (t) =>
  t
    .replace(/ㅤ/g, '')
    .toLowerCase()
    .replace(/[%+]/g, '')
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/#\s*/g, '# ')
    .replace(/\s+/g, ' ')
    .trim();

/** Linhas que o trade escreve diferente do Exile-UI (conferidas à mão pelo texto do trade em inglês e português). */
const OVERRIDE = {
  // "Monsters have #% increased Elemental Ailment Application" (o trade escreve "Monster have")
  'Monsters have # increased Elemental Ailment Application': 'Monstros têm a aplicação de afecção elemental aumentada em #%',
  // "Players have #% less Cooldown Recovery Rate": o trade só traz a versão "more" (+#%); a "less" é -#% no mesmo formato
  'Players have # less Cooldown Recovery Rate': 'Jogadores têm -#% de velocidade de recarga',
  // "#% less effect of Curses on Monsters"
  'less effect of Curses on Monsters': '-#% de efeito de maldições em monstros',
};

const [ptStats, enStats] = await Promise.all([get('br.pathofexile.com'), get('www.pathofexile.com')]);
const pt = flat(ptStats);
const en = flat(enStats);
const index = new Map();
for (const [id, text] of en) {
  const k = norm(text);
  if (!index.has(k)) index.set(k, []);
  index.get(k).push(id);
}

const data = JSON.parse(fs.readFileSync(file, 'utf8'));
let ok = 0;
let miss = 0;
for (const m of data.mods) {
  const out = m.patterns.map((variation) =>
    variation.map((line) => {
      if (OVERRIDE[line]) return OVERRIDE[line];
      const ids = index.get(norm(line)) ?? [];
      const texts = [...new Set(ids.map((i) => pt.get(i)).filter(Boolean))];
      return texts[0] ? texts[0].replace(/ㅤ/g, '').trim() : null;
    }),
  );
  if (out.length && out.every((v) => v.every(Boolean))) {
    m.ptPatterns = out;
    ok++;
  } else {
    delete m.ptPatterns;
    if (m.patterns.length) {
      miss++;
      console.log(`sem texto em português: ${m.id} ${JSON.stringify(m.patterns[0])}`);
    }
  }
}
data._sourcePt = 'ptPatterns: texto em português dos modificadores, do site de trade br.pathofexile.com (mesmos ids do inglês).';
fs.writeFileSync(file, JSON.stringify(data, null, 1) + '\n', 'utf8');
console.log(`${ok} modificadores com texto em português, ${miss} sem (a maioria são mods antigos que não rolam mais).`);
