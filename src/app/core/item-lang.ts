/**
 * Tradutor do texto de item copiado num cliente em português (Ctrl+C / Ctrl+Alt+C) para o formato em inglês,
 * que é o que o item-parser, o mapa e a checagem de preço entendem.
 *
 * - Rótulos e valores fixos (Classe do Item, Raridade, Nível do Item, Corrompido...): tabela dos textos do cliente
 *   (client_strings do Exiled Exchange 2, MIT).
 * - Modificadores: o texto em português é ligado ao id do site de trade (br.pathofexile.com) e depois ao texto em
 *   inglês do MESMO id (www.pathofexile.com). Os ids são iguais nos dois idiomas.
 * - Classe, base e nome de único: nomes do poe2db (public/data/names-pt.json) ao contrário.
 * Linhas que não conseguimos traduzir ficam como vieram (nunca quebram a leitura).
 */

export interface PtDicts {
  /** Chave normalizada do texto em português → candidatos (texto pt e texto en do mesmo id, com "#"). */
  statPtToEn: StatMap;
  /** português → inglês. */
  classes: Map<string, string>;
  bases: Map<string, string>;
  uniques: Map<string, string>;
  items: Map<string, string>;
  /** Itens, gemas, únicos e moedas das listas do trade (português → inglês). */
  names: Map<string, string>;
  /** Nome em inglês exato do site (com apóstrofos), pelo nome sem apóstrofo e em minúsculas. */
  exact?: Map<string, string>;
}

export interface StatCand {
  pt: string;
  en: string;
  re?: RegExp;
}
export type StatMap = Map<string, StatCand[]>;

export function isPtItemText(text: string): boolean {
  return /^Classe do Item: /m.test(text);
}

/** Troca números por "#" (igual para o item e para o site) e tira o "+" da frente. */
export function statKey(text: string): string {
  return text
    .replace(/ㅤ/g, '')
    .replace(/\((-?\d+(?:\.\d+)?)[-–](-?\d+(?:\.\d+)?)\)/g, '')
    .replace(/#/g, '0')
    .replace(/[+-]?\d+(?:\.\d+)?/g, '#')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/** Monta o mapa "texto pt (normalizado) → candidatos" cruzando as duas listas de modificadores pelo id. */
export function buildStatMap(ptStats: { entries: { id: string; text: string }[] }[], enStats: { entries: { id: string; text: string }[] }[]): StatMap {
  const enById = new Map<string, string>();
  for (const g of enStats) for (const e of g.entries) enById.set(e.id, e.text);
  const out: StatMap = new Map();
  const add = (pt: string, en: string) => {
    const k = statKey(pt);
    const list = out.get(k) ?? [];
    if (!list.some((c) => c.pt === pt && c.en === en)) list.push({ pt, en });
    out.set(k, list);
  };
  for (const g of ptStats) {
    for (const e of g.entries) {
      const en = enById.get(e.id);
      if (!en) continue;
      add(e.text, en);
      // Modificador de várias linhas: o item traz uma linha por vez.
      const pl = e.text.split('\n');
      const el = en.split('\n');
      if (pl.length > 1 && pl.length === el.length) pl.forEach((l, i) => add(l, el[i]));
    }
  }
  return out;
}

/** Um número do item, com a faixa opcional "45(40-49)"; o grupo 1 é o número inteiro como aparece. */
const NUM = '([+-]?\\d+(?:\\.\\d+)?(?:\\([^)]*\\))?)';
const ESCAPE = /[.*+?^${}()|[\]\\]/g;

/** Expressão que reconhece o texto em português com números no lugar dos "#" (números fixos do texto ficam exatos). */
function candRegex(c: StatCand): RegExp {
  if (c.re) return c.re;
  const src = c.pt
    .replace(/ㅤ/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .split('#')
    .map((p) => p.replace(ESCAPE, '\\$&'))
    // Sinal colado no "#" (o item traz o sinal junto do número): sai do texto, menos o "-" entre dois números ("#-#").
    .map((p, i, a) => (i < a.length - 1 && (i === 0 || p.length > 1) ? p.replace(/\\\+$|-$/, '') : p))
    .join(NUM)
    .replace(/ /g, '\\s+');
  return (c.re = new RegExp('^' + src + '$', 'i'));
}

type Entries = { id?: string; entries?: { name?: string; type?: string; text?: string }[] }[];

/**
 * Nomes em português → inglês a partir das listas do trade (itens, gemas, únicos, moedas). O site devolve as duas
 * línguas na mesma ordem, então a posição liga cada nome. Grupos com tamanhos diferentes ficam de fora.
 */
export function buildNameMap(enItems: Entries, ptItems: Entries, enStatic: Entries, ptStatic: Entries): Map<string, string> {
  const out = new Map<string, string>();
  type E = { name?: string; type?: string; text?: string };
  const label = (e: E) => e.name ?? e.type ?? e.text ?? '';
  const add = (e: E, pe: E) => {
    for (const k of ['name', 'type', 'text'] as const) {
      const a = e[k];
      const b = pe[k];
      if (a && b && !out.has(b)) out.set(b, a);
    }
  };
  /**
   * Mesma ordem nos dois idiomas, mas o português pode ter algumas entradas a menos ou a mais. Alinha as duas listas
   * (Needleman-Wunsch em faixa estreita) comparando as letras dos nomes (muitos são parecidos: Zenith/Zênite).
   * Conferido contra os nomes do poe2db: 99,7% de acerto.
   */
  const trigrams = (s: string): Set<string> => {
    const t = '  ' + s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, '') + ' ';
    const set = new Set<string>();
    for (let i = 0; i + 3 <= t.length; i++) set.add(t.slice(i, i + 3));
    return set;
  };
  const similarity = (a: Set<string>, b: Set<string>): number => {
    let c = 0;
    for (const x of a) if (b.has(x)) c++;
    return c / (a.size + b.size - c || 1);
  };
  const align = (E: E[], P: E[]) => {
    const N = E.length;
    const M = P.length;
    const BAND = 12;
    const GAP = -0.4;
    const NEG = -1e9;
    const Et = E.map((e) => trigrams(label(e)));
    const Pt = P.map((e) => trigrams(label(e)));
    const score: Map<number, number>[] = Array.from({ length: N + 1 }, () => new Map());
    const move: Map<number, string>[] = Array.from({ length: N + 1 }, () => new Map());
    const at = (i: number, j: number) => score[i].get(j) ?? NEG;
    score[0].set(0, 0);
    for (let i = 0; i <= N; i++) {
      for (let j = Math.max(0, i - BAND); j <= Math.min(M, i + BAND); j++) {
        if (i === 0 && j === 0) continue;
        let best = NEG;
        let mv = '';
        if (i > 0 && j > 0) {
          const v = at(i - 1, j - 1) + similarity(Et[i - 1], Pt[j - 1]) - 0.1;
          if (v > best) (best = v), (mv = 'd');
        }
        if (i > 0 && at(i - 1, j) + GAP > best) (best = at(i - 1, j) + GAP), (mv = 'u');
        if (j > 0 && at(i, j - 1) + GAP > best) (best = at(i, j - 1) + GAP), (mv = 'l');
        score[i].set(j, best);
        move[i].set(j, mv);
      }
    }
    let i = N;
    let j = M;
    while (i > 0 || j > 0) {
      const mv = move[i].get(j);
      if (mv === 'd') {
        add(E[i - 1], P[j - 1]);
        i--;
        j--;
      } else if (mv === 'u') i--;
      else if (mv === 'l') j--;
      else break;
    }
  };
  const pair = (en: Entries, pt: Entries) => {
    en.forEach((g, gi) => {
      const p = pt[gi];
      if (!p || p.id !== g.id) return;
      align(g.entries ?? [], p.entries ?? []);
    });
  };
  pair(enItems, ptItems);
  pair(enStatic, ptStatic);
  return out;
}

export function buildDicts(
  names: { classes?: Record<string, string>; bases?: Record<string, string>; uniques?: Record<string, string>; items?: Record<string, string> },
  statPtToEn: StatMap,
  tradeNames: Map<string, string> = new Map(),
): PtDicts {
  const rev = (o: Record<string, string> = {}) => new Map(Object.entries(o).map(([en, pt]) => [pt, en]));
  // Os nomes do poe2db não trazem apóstrofo ("Alphas Howl"); o site de trade exige o nome exato ("Alpha's Howl").
  const exact = new Map<string, string>();
  for (const en of tradeNames.values()) exact.set(en.toLowerCase().replace(/[’']/g, ''), en);
  return { statPtToEn, classes: rev(names.classes), bases: rev(names.bases), uniques: rev(names.uniques), items: rev(names.items), names: tradeNames, exact };
}

/** Rótulo "Chave: valor" em português → inglês. Usado nas linhas de propriedade. */
const LABELS: Record<string, string> = {
  'Classe do Item': 'Item Class',
  Raridade: 'Rarity',
  'Nível do Item': 'Item Level',
  'Nível da Pedra-guia': 'Waystone Tier',
  'Tamanho da Pilha': 'Stack Size',
  Encaixes: 'Sockets',
  Qualidade: 'Quality',
  'Dano Físico': 'Physical Damage',
  'Dano Elemental': 'Elemental Damage',
  'Dano Elétrico': 'Lightning Damage',
  'Dano de Frio': 'Cold Damage',
  'Dano de Fogo': 'Fire Damage',
  'Chance de Golpe Crítico': 'Critical Hit Chance',
  'Ataques por Segundo': 'Attacks per Second',
  Armadura: 'Armour',
  Evasão: 'Evasion',
  'Escudo de Energia': 'Energy Shield',
  'Chance de Bloqueio': 'Block chance',
  'Espaços de Patuás': 'Charm Slots',
  'Salvaguarda Rúnica': 'Runic Ward',
  Espírito: 'Spirit',
  'Tempo de Recarregamento': 'Reload Time',
  'Concede Habilidade': 'Grants Skill',
  Nota: 'Note',
  Nível: 'Level',
  'Renascimentos Disponíveis': 'Revives Available',
  'Tamanho de Grupos de Monstros': 'Monster Pack Size',
  'Monstros Mágicos': 'Magic Monsters',
  'Monstros Raros': 'Rare Monsters',
  'Chance de obtenção de Pedra-guia': 'Waystone Drop Chance',
  'Raridade de Itens': 'Item Rarity',
  'Raridade de Monstros': 'Monster Rarity',
  'Efetividade do Monstro': 'Monster Effectiveness',
};

const RARITY: Record<string, string> = { Normal: 'Normal', Mágico: 'Magic', Raro: 'Rare', Único: 'Unique', Gema: 'Gem', Moeda: 'Currency' };

const FLAGS: Record<string, string> = {
  Corrompido: 'Corrupted',
  Espelhado: 'Mirrored',
  'Não identificado': 'Unidentified',
  'Corrompido Duas Vezes': 'Twice Corrupted',
  'Sem Identificação': 'Unidentified',
  'Não Identificado': 'Unidentified',
  Santificado: 'Sanctified',
};

const ATTR: Record<string, string> = { For: 'Str', Des: 'Dex', Int: 'Int', Força: 'Strength', Destreza: 'Dexterity', Inteligência: 'Intelligence' };

// O cliente em português escreve o sufixo ora em português ((runa)), ora já em inglês ((rune), como nos itens copiados no jogo).
const SUFFIX_KIND: Record<string, string> = {
  implícito: 'implicit',
  runa: 'rune',
  melhoria: 'enchant',
  profanado: 'desecrated',
  criado: 'crafted',
  rompido: 'fractured',
  implicit: 'implicit',
  rune: 'rune',
  enchant: 'enchant',
  desecrated: 'desecrated',
  crafted: 'crafted',
  fractured: 'fractured',
};

/** Cabeçalho de modificador do Ctrl+Alt+C: { Modificador de Prefixo "Nome" (Nível: 1) — Tags } → formato em inglês. */
function translateHeader(line: string): string {
  // "{ Melhoria de Corrupção — Vida }" e "{ Melhoria }": sem a palavra "Modificador" (no inglês: Corruption Enhancement / Enhancement).
  const enh = /^\{\s*Melhoria(\s+de\s+Corrup[çc][ãa]o)?\s*(?:—\s*(.+?))?\s*\}$/i.exec(line);
  if (enh) return `{ ${enh[1] ? 'Corruption Enhancement' : 'Enhancement'}${enh[2] ? ` — ${enh[2]}` : ''} }`;
  const m = /^\{\s*(.*?)\s*(?:"([^"]+)")?\s*(?:\((?:Nível|Nivel|Categoria|Tier|Rank)\s*:\s*(\d+)\))?\s*(?:—\s*(.+?))?\s*\}$/i.exec(line);
  if (!m) return line;
  const words = m[1].toLowerCase();
  const origin = /profan/.test(words) ? 'Desecrated' : /rompid|fratur/.test(words) ? 'Fractured' : /cri(ou|ado)|mestre/.test(words) ? 'Crafted' : /ess[êe]ncia/.test(words) ? 'Essence' : /corromp/.test(words) ? 'Corrupted' : '';
  const kind = /prefixo/.test(words) ? 'Prefix Modifier' : /sufixo/.test(words) ? 'Suffix Modifier' : /impl[íi]cito/.test(words) ? 'Implicit Modifier' : /[úu]nico/.test(words) ? 'Unique Modifier' : /runa/.test(words) ? 'Rune Modifier' : /melhoria/.test(words) ? 'Enchant Modifier' : 'Modifier';
  const name = m[2] ? ` "${m[2]}"` : '';
  const tier = m[3] ? ` (Tier: ${m[3]})` : '';
  const tags = m[4] ? ` — ${m[4]}` : '';
  return `{ ${origin ? origin + ' ' : ''}${kind}${name}${tier}${tags} }`;
}

/** Linha de modificador: acha o id pelo texto em português e devolve o texto em inglês com os mesmos números. */
function translateModLine(line: string, d: PtDicts): string {
  const clean = line.replace(/ㅤ/g, '').trim();
  let body = clean;
  let suffix = '';
  const sm = /\s\((implícito|runa|melhoria|profanado|criado|rompido|implicit|rune|enchant|desecrated|crafted|fractured)\)$/i.exec(clean);
  if (sm) {
    body = clean.slice(0, sm.index);
    suffix = ` (${SUFFIX_KIND[sm[1].toLowerCase()]})`;
  }
  // "Legado de Prata(Ametista-Topázio)": o intervalo de cores não faz parte do texto do modificador.
  body = body.replace(/\s*\((?:[^\d()\s]+)-(?:[^\d()\s]+)\)/, '');
  let unscal = '';
  const um = /\s+—\s+Valor não escalável$/.exec(body);
  if (um) {
    body = body.slice(0, um.index);
    unscal = ' — Unscalable Value';
  }
  const tryBody = (text: string): string => {
  const cands = d.statPtToEn.get(statKey(text));
  if (!cands) return '';
  let filled = '';
  for (const c of cands) {
    const m = candRegex(c).exec(text.trim());
    if (!m) continue;
    // Os números do item (com a faixa "45(40-49)" quando há) entram no lugar dos "#" do texto em inglês.
    // Texto em português com "-#" (sentido invertido: "-7% de dano" = "7% less Damage"): o número entra sem o sinal.
    const inverted = /-#/.test(c.pt);
    let i = 1;
    filled = c.en.replace(/\+?#/g, () => {
      const t = m[i++];
      return t === undefined ? '#' : inverted ? t.replace(/^-/, '') : t;
    });
    break;
  }
  return filled;
  };
  // "Tem 2 espaços de patuá" no item, "Tem # espaço de patuá" no site: sem achar, tenta de novo com as palavras no singular.
  const filled = tryBody(body) || tryBody(body.replace(/\b(\p{L}{3,})s\b/gu, '$1'));
  if (!filled) return line;
  return filled + unscal + suffix;
}

function translateProperty(line: string, d: PtDicts): string | null {
  const m = /^([^:{]+?):\s*(.*)$/.exec(line);
  if (!m) return null;
  const label = LABELS[m[1].trim()];
  if (!label) return null;
  let value = m[2].replace(/\(aumentado\)/gi, '(augmented)').replace(/\(n[ãa]o atendido\)/gi, '(unmet)');
  if (label === 'Rarity') value = RARITY[value.trim()] ?? value;
  if (label === 'Item Class') value = d.classes.get(value.trim()) ?? value;
  return `${label}: ${value}`;
}

/**
 * Traduz o texto de um item em português para o formato em inglês. Se o texto não é português, devolve como veio.
 */
export function translateItemText(raw: string, d: PtDicts): string {
  if (!isPtItemText(raw)) return raw;
  const lines = raw.replace(/\r/g, '').split('\n');
  const out: string[] = [];
  let section = 0;
  let nameLines = 0;
  let rarity = '';
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (/^-{8}$/.test(line)) {
      section++;
      out.push(line);
      continue;
    }
    if (!line) {
      out.push(rawLine);
      continue;
    }
    // Cabeçalho do item: nomes (único: nome + base; raro: nome + base; mágico/normal: uma linha)
    if (section === 0) {
      const p = translateProperty(line, d);
      if (p) {
        if (p.startsWith('Rarity: ')) rarity = p.slice(8);
        out.push(p);
        continue;
      }
      nameLines++;
      const known = d.uniques.get(line) ?? d.bases.get(line) ?? d.items.get(line) ?? d.names.get(line);
      // Nome aleatório de raro não está nas listas: fica como veio.
      out.push(known ? (d.exact?.get(known.toLowerCase().replace(/[’']/g, '')) ?? known) : line);
      continue;
    }
    if (FLAGS[line]) {
      out.push(FLAGS[line]);
      continue;
    }
    if (line.startsWith('{')) {
      out.push(translateHeader(line));
      continue;
    }
    if (line === 'Requisitos:') {
      out.push('Requirements:');
      continue;
    }
    // "Requer: Nível 55, 30 For, 20 Int" (PoE2, numa linha só)
    if (line.startsWith('Requer: ')) {
      out.push('Requires: ' + line.slice(8).replace(/Nível/g, 'Level').replace(/\b(For|Des|Int)\b/g, (a) => ATTR[a] ?? a));
      continue;
    }
    // Dentro do bloco de requisitos: "Nível: 55", "For: 30"...
    const req = /^(Nível|For|Des|Int|Força|Destreza|Inteligência):\s*(\d+)(.*)$/.exec(line);
    if (req && (out[out.length - 1] === 'Requirements:' || /^(Level|Str|Dex|Int|Strength|Dexterity|Intelligence): /.test(out[out.length - 1] ?? ''))) {
      out.push(`${req[1] === 'Nível' ? 'Level' : (ATTR[req[1]] ?? req[1])}: ${req[2]}${req[3]}`);
      continue;
    }
    const prop = translateProperty(line, d);
    if (prop) {
      out.push(prop);
      continue;
    }
    if (line.startsWith('Encaixes: ')) {
      out.push('Sockets: ' + line.slice(10));
      continue;
    }
    out.push(translateModLine(line, d));
  }
  void nameLines;
  void rarity;
  return out.join('\n');
}
