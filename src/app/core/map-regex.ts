import type { MapModDef } from './map-parser';

/** Idioma do cliente do jogo (a busca compara com o texto que o cliente mostra). */
export type MapLang = 'en' | 'pt';

/**
 * Busca de waystones para o stash/vendedor (ideia do poe2.re/waystone; tokens calculados aqui).
 *
 * Sintaxe da busca do PoE2: termos entre aspas separados por espaço = E; "a|b" = OU;
 * "!a|b" = NÃO (nem a nem b). Limite de 250 caracteres.
 *
 * Para cada modificador escolhemos o menor trecho do texto em inglês que não aparece em
 * nenhum outro modificador, nas linhas que todo waystone tem, nem nas linhas extras que
 * os mods atuais trazem ("#% more Waystones found in Area", "#% more Pack size"...).
 */

export const SEARCH_LIMIT = 250;

/** Texto que aparece em (quase) todo waystone e que um token não pode acertar por engano. */
const COMMON = [
  'waystone tier',
  'waystone drop chance',
  'item quantity',
  'item rarity',
  'monster pack size',
  'monster rarity',
  'monster effectiveness',
  'revives available',
  'item level',
  'corrupted',
  'unidentified',
  'waystone',
  'can be used in a map device',
  'allowing you to enter a map',
  // Linhas extras dos mods atuais (poe2db, Waystones):
  '# more waystones found in area',
  '# more rarity of items found in this area',
  '# more pack size',
  '# more magic and rare monsters',
  'rare monsters have # more chance of monster modifiers',
  'monsters have # more effectiveness',
  '# increased rare monsters',
  '# increased waystones found in area',
];

/** O mesmo, no texto do cliente em português (só serve para o token não acertar essas linhas por engano). */
const COMMON_PT = [
  'nível da pedra-guia',
  'chance de obtenção de pedra-guia',
  'quantidade de itens',
  'raridade de itens',
  'tamanho de grupos de monstros',
  'raridade de monstros',
  'efetividade do monstro',
  'renascimentos disponíveis',
  'nível do item',
  'corrompido',
  'não identificado',
  'pedra-guia',
  'pedras-guia encontradas na área',
  'raridade de itens encontrados nesta área',
  'tamanho de grupos',
  'monstros mágicos e raros',
  'modificadores de monstros',
  'efetividade',
  'monstros raros',
];

/** Texto do padrão em minúsculas; "#" marca onde o item tem um número. */
function plain(pattern: string): string {
  return pattern.toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Trechos sem número: o token não pode atravessar o "#" (ex.: "have 1 additional"). */
function segments(line: string): string[] {
  return line
    .split('#')
    .map((p) => p.trim())
    .filter(Boolean);
}

/**
 * Token de cada modificador no texto do cliente em português: o mesmo método, mas letras acentuadas viram "." (a busca do
 * jogo aceita regex, e assim o token não depende de acento) e a conferência é feita como regex contra as outras linhas.
 * Tokens de pelo menos 4 caracteres (palavras em português são longas e os curtos acertam texto demais).
 */
function buildMapTokensPt(defs: MapModDef[]): Map<string, string> {
  const texts = defs.map((d) => ({ id: d.id, lines: (d.ptPatterns ?? []).map((p) => p.map(plain)).flat() }));
  const out = new Map<string, string>();
  const dotted = (seg: string) => seg.replace(/[^a-z' #-]/g, '.');
  for (const { id, lines } of texts) {
    if (!lines.length) continue;
    const banned = [...texts.filter((t) => t.id !== id).flatMap((t) => t.lines), ...COMMON_PT].map((b) => b.replace(/#/g, ' '));
    const ok = (tok: string) => {
      if (!/^[a-z][a-z.' -]*[a-z]$/.test(tok) || (tok.match(/\./g) ?? []).length > 2) return false;
      // Trecho que atravessa espaço: cada pedaço com pelo menos 2 letras ("da d" acerta texto demais).
      if (tok.split(' ').some((w) => w.length === 1)) return false;
      const rx = new RegExp(tok);
      return lines.every((l) => segments(l).some((s) => rx.test(s))) && !banned.some((b) => rx.test(b));
    };
    const segs = segments(lines[0]);
    const pick = (allowSpace: boolean) => {
      for (let len = 4; len <= 24; len++) {
        for (const seg of segs) {
          const d = dotted(seg);
          for (let i = 0; i + len <= d.length; i++) {
            const tok = d.slice(i, i + len);
            if (!allowSpace && tok.includes(' ')) continue;
            if (ok(tok)) return tok;
          }
        }
      }
      return '';
    };
    const best = pick(false) || pick(true);
    if (best) out.set(id, best);
  }
  return out;
}

/** Token de cada modificador (id → trecho curto). Mods sem token único ficam de fora. */
export function buildMapTokens(defs: MapModDef[], lang: MapLang = 'en'): Map<string, string> {
  if (lang === 'pt') return buildMapTokensPt(defs);
  const texts = defs.map((d) => ({ id: d.id, lines: d.patterns.map((p) => p.map(plain)).flat() }));
  const out = new Map<string, string>();
  for (const { id, lines } of texts) {
    if (!lines.length) continue;
    const banned = [...texts.filter((t) => t.id !== id).flatMap((t) => t.lines), ...COMMON].map((b) => b.replace(/#/g, ' '));
    const ok = (tok: string) =>
      /^[a-z][a-z' ]*[a-z]$/.test(tok) &&
      // precisa aparecer em TODAS as variações do modificador (ex.: "increased" e "additional")
      lines.every((l) => segments(l).some((s) => s.includes(tok))) &&
      !banned.some((b) => b.includes(tok));
    const segs = segments(lines[0]);
    const pick = (allowSpace: boolean) => {
      for (let len = 3; len <= 24; len++) {
        for (const seg of segs) {
          for (let i = 0; i + len <= seg.length; i++) {
            const tok = seg.slice(i, i + len);
            if (!allowSpace && tok.includes(' ')) continue;
            if (ok(tok)) return tok;
          }
        }
      }
      return '';
    };
    // Preferimos um pedaço de palavra ("enf"); se não houver, aceitamos atravessar espaço ("re ch").
    const best = pick(false) || pick(true);
    if (best) out.set(id, best);
  }
  return out;
}

/* ---------------- Propriedades do waystone com valor mínimo ---------------- */

/** Propriedades que podem ter mínimo: rótulo no item (Ctrl+C) e o começo da busca. */
export const MAP_PROPS: { key: string; label: string; prefix: string; ptPrefix: string }[] = [
  { key: 'rarity', label: 'Item Rarity', prefix: 'em rarity: \\+?', ptPrefix: 'raridade de itens: \\+?' },
  { key: 'quantity', label: 'Item Quantity', prefix: 'tity: \\+?', ptPrefix: 'quantidade de itens: \\+?' },
  { key: 'pack', label: 'Monster Pack Size', prefix: 'ck size: \\+?', ptPrefix: 'grupos de monstros: \\+?' },
  { key: 'monsterRarity', label: 'Monster Rarity', prefix: 'er rarity: \\+?', ptPrefix: 'raridade de monstros: \\+?' },
  { key: 'waystones', label: 'Waystone Drop Chance', prefix: 'op chance: \\+?', ptPrefix: 'o de pedra-guia: \\+?' },
  { key: 'effectiveness', label: 'Monster Effectiveness', prefix: 'ness: \\+?', ptPrefix: 'efetividade do monstro: \\+?' },
];

/** Inteiros >= n (1..199), incluindo 3 dígitos: 45 → "(4[5-9]|[5-9]\d|\d{3})". */
export function atLeastNum(n: number): string {
  n = Math.max(1, Math.min(199, Math.floor(n)));
  const parts: string[] = [];
  if (n < 100) {
    const t = Math.floor(n / 10);
    const u = n % 10;
    if (t === 0) parts.push(u === 1 ? '[1-9]' : `[${u}-9]`, '[1-9]\\d');
    else {
      parts.push(u === 0 ? `${t}\\d` : u === 9 ? `${t}9` : `${t}[${u}-9]`);
      if (t < 9) parts.push(t + 1 === 9 ? '9\\d' : `[${t + 1}-9]\\d`);
    }
    parts.push('\\d{3}');
  } else {
    const r = n - 100;
    const t = Math.floor(r / 10);
    const u = r % 10;
    parts.push(u === 0 ? `1${t}\\d` : u === 9 ? `1${t}9` : `1${t}[${u}-9]`);
    if (t < 9) parts.push(t + 1 === 9 ? '19\\d' : `1[${t + 1}-9]\\d`);
    parts.push('[2-9]\\d\\d');
  }
  return parts.length === 1 ? parts[0] : `(${parts.join('|')})`;
}

/** Busca de uma propriedade com mínimo: "em rarity: \+?(5\d|[6-9]\d|\d{3})%". */
export function minTerm(key: string, min: number, lang: MapLang = 'en'): string {
  const p = MAP_PROPS.find((x) => x.key === key);
  return p && min > 0 ? `"${lang === 'pt' ? p.ptPrefix : p.prefix}${atLeastNum(min)}%"` : '';
}

/* ---------------- Montagem da busca ---------------- */

export type FindMode = 'priority' | 'any' | 'all';

export interface MapSearchInput {
  avoid: string[]; // ids a evitar
  want: string[]; // ids desejados (já filtrados por "só prioritários", se for o caso)
  findMode: FindMode;
  mins: Record<string, number>;
  useAvoid: boolean;
  useFind: boolean;
}

export interface MapSearch {
  /** Busca pronta para colar no jogo. */
  text: string;
  avoidUsed: string[];
  wantUsed: string[];
  /** Ids sem token único (não entram na busca). */
  noToken: string[];
  /** Ids que não couberam nos 250 caracteres. */
  cut: string[];
  minsUsed: string[];
}

export function buildMapSearch(input: MapSearchInput, tokens: Map<string, string>): MapSearch {
  const res: MapSearch = { text: '', avoidUsed: [], wantUsed: [], noToken: [], cut: [], minsUsed: [] };
  const terms: string[] = [];
  const total = (extra: string[]) => [...terms, ...extra].filter(Boolean).join(' ').length;

  // Mínimos primeiro (são curtos e o jogador os escolheu um a um).
  if (input.useFind) {
    for (const p of MAP_PROPS) {
      const t = minTerm(p.key, input.mins[p.key] ?? 0);
      if (!t) continue;
      if (total([t]) > SEARCH_LIMIT) continue;
      terms.push(t);
      res.minsUsed.push(p.key);
    }
  }

  // Evitar: um termo só, "!a|b|c".
  if (input.useAvoid) {
    const parts: string[] = [];
    for (const id of input.avoid) {
      const tok = tokens.get(id);
      if (!tok) {
        res.noToken.push(id);
        continue;
      }
      const next = '"!' + [...parts, tok].join('|') + '"';
      if (total([next]) > SEARCH_LIMIT) {
        res.cut.push(id);
        continue;
      }
      parts.push(tok);
      res.avoidUsed.push(id);
    }
    if (parts.length) terms.push('"!' + parts.join('|') + '"');
  }

  // Encontrar: "a|b" (pelo menos um) ou "a" "b" (todos).
  if (input.useFind) {
    const parts: string[] = [];
    const fits = (cand: string[]) => {
      const t = input.findMode === 'all' ? cand.map((p) => `"${p}"`) : cand.length ? ['"' + cand.join('|') + '"'] : [];
      return total(t) <= SEARCH_LIMIT;
    };
    for (const id of input.want) {
      const tok = tokens.get(id);
      if (!tok) {
        res.noToken.push(id);
        continue;
      }
      if (!fits([...parts, tok])) {
        res.cut.push(id);
        continue;
      }
      parts.push(tok);
      res.wantUsed.push(id);
    }
    if (parts.length) {
      if (input.findMode === 'all') terms.push(...parts.map((p) => `"${p}"`));
      else terms.push('"' + parts.join('|') + '"');
    }
  }

  res.text = terms.join(' ');
  return res;
}
