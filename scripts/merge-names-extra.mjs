/**
 * Mescla em public/data/names-pt.json (items) os nomes oficiais em português de currencies, essências, presságios
 * (omens), runas e núcleos d'alma, vindos das páginas /pt/ do poe2db.tw e guardados em scripts/names-pt-extra.txt
 * (uma linha "Nome em inglês|Nome em português"). Os endereços do site perdem os apóstrofos; este script os devolve
 * (Blacksmith's Whetstone, Hinekora's Lock, Hayoxi's Soul Core...). Rode depois do import-poe2db-names.mjs.
 *
 * Uso: node scripts/merge-names-extra.mjs
 */
import fs from 'node:fs';

const POSSESSIVE = /\b(Blacksmith|Arcanist|Armourer|Glassblower|Gemcutter|Jeweller|Artificer|Architect|Hinekora|Yaomac|Kopec|Kamasa|Yugul|Esh|Tul|Xoph|Chayula|Uul-Netol)s\b/g;

function fixEnglish(slug) {
  return slug
    .replace(/_/g, ' ')
    .replace(POSSESSIVE, "$1's")
    .replace(/^([A-Z][a-z]+)s (Soul Core of|Thesis)/, "$1's $2");
}

const file = 'public/data/names-pt.json';
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
let added = 0;
for (const line of fs.readFileSync('scripts/names-pt-extra.txt', 'utf8').split(/\r?\n/)) {
  const i = line.indexOf('|');
  if (i < 0) continue;
  const en = fixEnglish(line.slice(0, i).trim());
  const pt = line.slice(i + 1).trim();
  if (en && pt && !data.items[en]) {
    data.items[en] = pt;
    added++;
  }
}
fs.writeFileSync(file, JSON.stringify(data, null, 1) + '\n', 'utf8');
console.log(`adicionados ${added}; total de itens ${Object.keys(data.items).length}`);
