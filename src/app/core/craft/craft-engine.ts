import type { Action, ApplyResult, CraftClassData, CraftItem, CraftMod, CraftRow, CraftSocket, Material, Omen, Rarity } from './craft-types';

/** Regras do craft do PoE2 (patch 0.5.x). Funções puras: nada aqui mexe na tela. Pesos e níveis vêm dos dados do PoE2DB. */

/** Limite de modificadores explícitos por lado (prefixo ou sufixo). */
export const MAX_PER_SIDE: Record<Rarity, number> = { normal: 0, magic: 1, rare: 3 };

/** Runa que permite +1 sufixo (PoE2DB: "All Equipment: +1 Suffix Modifier allowed", Limited to 1, não sai do soquete). */
export const SERLE_FAM = 'SerlesTriumph';
/** Runa que permite +1 modificador criado (essência) além do 1 de base (PoE2DB: "Can have 1 additional Crafted Modifiers", Limited to 1, socket-bound). */
export const ASTRID_FAM = 'AstridsCreativity';
/** Runas presas ao soquete: limitadas a 1 de cada e não saem depois de colocadas. */
export const isBound = (s: { fam: string }): boolean => s.fam === SERLE_FAM || s.fam === ASTRID_FAM;

/** Quantos modificadores de essência (criados) o item aceita: 1, mais 1 com a Astrid's Creativity. */
export const essenceMax = (item: CraftItem): number => 1 + ((item.socketed ?? []).some((s) => s.fam === ASTRID_FAM) ? 1 : 0);

/** Limite do lado (1 = prefixo, 2 = sufixo). A Serle's Triumph soquetada soma +1 sufixo (raridade não confirmada: só aplico em raro). */
export const sideMax = (item: CraftItem, gen: 1 | 2, rarity: Rarity = item.rarity): number =>
  MAX_PER_SIDE[rarity] + (rarity === 'rare' && gen === 2 && (item.socketed ?? []).some(isBound) ? 1 : 0);

/** Total de modificadores que o item raro aceita. */
export const totalMax = (item: CraftItem): number => sideMax(item, 1, 'rare') + sideMax(item, 2, 'rare');

/* ------------------------------------------------------------------ materiais */

const orb = (id: string, action: Action, name: string, g = 0, p = 0): Material[] => {
  const list: Material[] = [{ id, action, name, minLvl: 0, tier: 'normal' }];
  if (g || p) {
    list.push({ id: id + ':greater', action, name: 'Greater ' + name.replace(/^Orb of /, 'Orb of '), minLvl: g, tier: 'greater' });
    list.push({ id: id + ':perfect', action, name: 'Perfect ' + name, minLvl: p, tier: 'perfect' });
  }
  return list;
};

/** Moedas (com as versões Greater e Perfect). Os níveis mínimos são os do PoE2DB. */
export const CURRENCIES: Material[] = [
  ...orb('transmute', 'transmute', 'Orb of Transmutation', 44, 70),
  ...orb('augment', 'augment', 'Orb of Augmentation', 44, 70),
  ...orb('regal', 'regal', 'Regal Orb', 35, 50),
  ...orb('alchemy', 'alchemy', 'Orb of Alchemy'),
  ...orb('chaos', 'chaos', 'Chaos Orb', 35, 50),
  ...orb('exalt', 'exalt', 'Exalted Orb', 35, 50),
  ...orb('annul', 'annul', 'Orb of Annulment'),
  ...orb('divine', 'divine', 'Divine Orb'),
  ...orb('fracture', 'fracture', 'Fracturing Orb'),
];

/**
 * Presságios implementados (os outros efeitos ainda não existem no simulador). Sinistral/Dextral Alchemy, Homogenising Exaltation e
 * Greater Annulment foram retirados do jogo (o PoE2DB ainda os lista, mas o poe.ninja da liga atual não; confirmado pelo autor).
 */
export const OMENS: Omen[] = [
  { id: 'om-sin-eras', name: 'Omen of Sinistral Erasure', effect: 'sinistral', actions: ['chaos'] },
  { id: 'om-dex-eras', name: 'Omen of Dextral Erasure', effect: 'dextral', actions: ['chaos'] },
  { id: 'om-whit', name: 'Omen of Whittling', effect: 'whittling', actions: ['chaos'] },
  { id: 'om-sin-exal', name: 'Omen of Sinistral Exaltation', effect: 'sinistral', actions: ['exalt'] },
  { id: 'om-dex-exal', name: 'Omen of Dextral Exaltation', effect: 'dextral', actions: ['exalt'] },
  { id: 'om-gr-exal', name: 'Omen of Greater Exaltation', effect: 'greater', actions: ['exalt'] },
  { id: 'om-sin-ann', name: 'Omen of Sinistral Annulment', effect: 'sinistral', actions: ['annul'] },
  { id: 'om-dex-ann', name: 'Omen of Dextral Annulment', effect: 'dextral', actions: ['annul'] },
  { id: 'om-light', name: 'Omen of Light', effect: 'light', actions: ['annul'] },
  { id: 'om-sin-necro', name: 'Omen of Sinistral Necromancy', effect: 'sinistral', actions: ['desecrate'] },
  { id: 'om-dex-necro', name: 'Omen of Dextral Necromancy', effect: 'dextral', actions: ['desecrate'] },
  { id: 'om-putre', name: 'Omen of Putrefaction', effect: 'putrefaction', actions: ['desecrate'] },
  { id: 'om-black', name: 'Omen of the Blackblooded', effect: 'kurgal', actions: ['desecrate'] },
  { id: 'om-liege', name: 'Omen of the Liege', effect: 'amanamu', actions: ['desecrate'] },
  { id: 'om-sover', name: 'Omen of the Sovereign', effect: 'ulaman', actions: ['desecrate'] },
  { id: 'om-echoes', name: 'Omen of Abyssal Echoes', effect: 'echoes', actions: ['reveal'] },
];

/** Ossos da profanação: o tipo depende da classe (armadura = Rib, arma = Jawbone, bijuteria = Collarbone). */
export function boneMaterials(data: CraftClassData): Material[] {
  const part = data.group === 'jewellery' ? 'Collarbone' : data.group === 'weapon' ? 'Jawbone' : 'Rib';
  const altered: Material[] = data.group === 'jewellery' && (data.sources ?? []).some((s) => s.id === 'otherworldly') ? [{ id: 'desecrate:Altered Collarbone', action: 'desecrate', name: 'Altered Collarbone', minLvl: 0, tier: 'corrupted', altered: true }] : [];
  return [
    { id: 'desecrate:Gnawed ' + part, action: 'desecrate', name: 'Gnawed ' + part, minLvl: 0, tier: 'lesser', maxIlvl: 64 },
    { id: 'desecrate:Preserved ' + part, action: 'desecrate', name: 'Preserved ' + part, minLvl: 0, tier: 'normal' },
    { id: 'desecrate:Ancient ' + part, action: 'desecrate', name: 'Ancient ' + part, minLvl: 40, tier: 'greater' },
    ...altered,
  ];
}

/** Essências disponíveis para a classe: a essência de cada linha (Lesser/Normal/Greater/Perfect). Alloy e corrompidas ficam de fora. */
export function essenceMaterials(data: CraftClassData): Material[] {
  const out: Material[] = [];
  const seen = new Set<string>();
  for (const r of data.essences) {
    const name = r.essence?.en ?? '';
    if (!name || r.alloy || seen.has(name + '|' + r.gen)) continue;
    seen.add(name + '|' + r.gen);
    // Essências corrompidas (Hysteria, Delirium, Abyss...) agem como as Perfect: tiram um modificador e garantem o novo.
    const tier = /^Lesser /.test(name) ? 'lesser' : /^Greater /.test(name) ? 'greater' : /^Perfect /.test(name) || r.perfect ? 'perfect' : r.removes ? 'corrupted' : 'normal';
    out.push({ id: 'essence:' + name + (r.gen === 2 ? ':s' : ''), action: 'essence', name, minLvl: 0, tier, row: r });
  }
  return out;
}

/** Alloys (Temple): tiram um modificador e garantem o da classe. */
export function alloyMaterials(data: CraftClassData): Material[] {
  const seen = new Set<string>();
  const out: Material[] = [];
  for (const r of data.alloys ?? []) {
    const name = r.essence?.en ?? '';
    const id = 'alloy:' + name + ':' + r.gen;
    if (!name || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, action: 'essence', name, minLvl: 0, tier: 'alloy', row: r });
  }
  return out;
}

/** Fluxos: trocam o tipo das resistências elementais. */
export const FLUXES: Material[] = [
  { id: 'flux:fire', action: 'flux', name: 'Blazing Flux', minLvl: 0, tier: 'normal', flux: { from: ['ColdResistance', 'LightningResistance'], to: 'FireResistance' } },
  { id: 'flux:cold', action: 'flux', name: 'Chilling Flux', minLvl: 0, tier: 'normal', flux: { from: ['FireResistance', 'LightningResistance'], to: 'ColdResistance' } },
  { id: 'flux:lightning', action: 'flux', name: 'Crackling Flux', minLvl: 0, tier: 'normal', flux: { from: ['FireResistance', 'ColdResistance'], to: 'LightningResistance' } },
  { id: 'flux:chaos', action: 'flux', name: 'Void Flux', minLvl: 0, tier: 'normal', flux: { from: ['FireResistance', 'ColdResistance', 'LightningResistance'], to: 'ChaosResistance' } },
];

/** Soquetes por classe (o jogo tem poucos: armadura de corpo 2, escudo 1, arco 2). */
export const maxSockets = (data: CraftClassData): number => (data.kind === 'body' || data.kind === 'bow' ? 3 : data.kind === 'shield' ? 2 : /staff|mace|spear|crossbow|sword|axe/.test(data.kind) ? 3 : 0);

/** Soquetes iniciais do item (o jogo dá 2 ao corpo e ao arco, 1 ao escudo). */
export const defaultSockets = (data: CraftClassData): number => (data.kind === 'body' || data.kind === 'bow' ? 2 : data.kind === 'shield' ? 1 : 0);

/** Runas, núcleos de alma e ídolos da classe, um material por efeito (Lesser/Normal/Greater/Perfect...). */
export function socketMaterials(data: CraftClassData): Material[] {
  return (data.sockets ?? []).map((s, i) => {
    const n = s.name.en;
    const tier = /^Lesser /.test(n) ? 'lesser' : /^Greater /.test(n) ? 'greater' : /^Perfect /.test(n) ? 'perfect' : 'normal';
    return { id: 'socket:' + i, action: 'socket' as const, name: n, minLvl: 0, tier, socket: s };
  });
}

/** Nome do tipo da essência sem o nível ("Greater Essence of Abrasion" → "Essence of Abrasion"). */
export const essenceType = (name: string): string => name.replace(/^(Lesser|Greater|Perfect) /, '');

/* ------------------------------------------------------------------ valores e textos */

const RANGE = /\((-?\d+(?:\.\d+)?)[—–-](-?\d+(?:\.\d+)?)\)/g;

/** As faixas "(a—b)" do texto, na ordem. */
export function rangesOf(text: string): [number, number][] {
  return [...text.matchAll(RANGE)].map((m) => [Number(m[1]), Number(m[2])]);
}

const roll = (min: number, max: number, rnd: () => number): number => {
  const dec = Math.max(String(min).split('.')[1]?.length ?? 0, String(max).split('.')[1]?.length ?? 0);
  if (dec) return Math.round((min + rnd() * (max - min)) * 10 ** dec) / 10 ** dec;
  return Math.floor(min + rnd() * (max - min + 1));
};

export const rollValues = (row: CraftRow, rnd: () => number): number[] => rangesOf(row.en).map(([a, b]) => roll(a, b, rnd));

/** Texto do modificador com os valores rolados no lugar das faixas (idioma 'en' ou 'pt'). */
export function modText(m: CraftMod, lang: 'en' | 'pt'): string {
  const t = lang === 'pt' && m.row.pt ? m.row.pt : m.row.en;
  let i = 0;
  return t.replace(RANGE, () => String(m.vals[i++] ?? ''));
}

/** Texto genérico da família ("Adds # to # Physical Damage"): faixas viram "#". */
export const genericText = (row: CraftRow, lang: 'en' | 'pt'): string => (lang === 'pt' && row.pt ? row.pt : row.en).replace(RANGE, '#');

/* ------------------------------------------------------------------ tiers */

export type TierMap = Map<string, number>;

/** T1 = o nível mais alto da família (como no jogo). Chave: família + lado. */
export function tierMap(data: CraftClassData): TierMap {
  const byFam = new Map<string, Set<number>>();
  for (const r of [...data.mods, ...data.essences, ...data.desecrated]) {
    const k = r.fam + '|' + r.gen;
    (byFam.get(k) ?? byFam.set(k, new Set()).get(k)!).add(r.lvl);
  }
  const out: TierMap = new Map();
  for (const [k, set] of byFam) [...set].sort((a, b) => b - a).forEach((lvl, i) => out.set(k + '|' + lvl, i + 1));
  return out;
}

export const tierOf = (tm: TierMap, r: CraftRow): number => tm.get(r.fam + '|' + r.gen + '|' + r.lvl) ?? 1;

/* ------------------------------------------------------------------ pool */

let uidSeq = 1;
export const newUid = (): number => uidSeq++;

const count = (item: CraftItem, gen: 1 | 2): number => item.mods.filter((m) => m.row.gen === gen).length;

/** Cabe mais um modificador deste lado? (no limite da raridade que o item terá.) */
export const slotOpen = (item: CraftItem, gen: 1 | 2, rarity: Rarity = item.rarity): boolean => count(item, gen) < sideMax(item, gen, rarity);

/**
 * Linhas que podem ser sorteadas agora: nível do item, nível mínimo da moeda, família ainda fora do item,
 * lado com vaga. `side` restringe a prefixo (1) ou sufixo (2).
 */
export function eligibleRows(item: CraftItem, data: CraftClassData, opts: { minLvl?: number; side?: 1 | 2; rarity?: Rarity } = {}): CraftRow[] {
  const fams = new Set(item.mods.map((m) => m.row.fam));
  const rarity = opts.rarity ?? item.rarity;
  return data.mods.filter(
    (r) => r.w > 0 && r.lvl <= item.ilvl && r.lvl >= (opts.minLvl ?? 0) && !fams.has(r.fam) && (!opts.side || r.gen === opts.side) && slotOpen(item, r.gen, rarity),
  );
}

export function pickWeighted<T extends { w: number }>(rows: T[], rnd: () => number): T | null {
  const total = rows.reduce((s, r) => s + r.w, 0);
  if (!total) return null;
  let x = rnd() * total;
  for (const r of rows) {
    x -= r.w;
    if (x < 0) return r;
  }
  return rows[rows.length - 1];
}

/* ------------------------------------------------------------------ aplicar */

const clone = (item: CraftItem): CraftItem => ({ ...item, mods: item.mods.map((m) => ({ ...m, vals: [...m.vals] })), socketed: [...(item.socketed ?? [])], sockets: item.sockets ?? 0 });
const fail = (key: string, params?: Record<string, string | number>): ApplyResult => ({ ok: false, key, params });

const makeMod = (row: CraftRow, rnd: () => number, src: CraftMod['src'] = 'explicit'): CraftMod => ({ uid: newUid(), row, vals: rollValues(row, rnd), src, fractured: false });

/** Sorteia e põe um modificador no item (devolve null se a pool está vazia). */
function addRandom(item: CraftItem, data: CraftClassData, rnd: () => number, minLvl: number, side?: 1 | 2, sameTag = false): CraftMod | null {
  let rows = eligibleRows(item, data, { minLvl, side });
  if (sameTag) {
    // Homogenising: só modificadores que dividem alguma tag com os que o item já tem.
    const tags = new Set(item.mods.flatMap((m) => m.row.tags));
    rows = rows.filter((r) => r.tags.some((t) => tags.has(t)));
  }
  const row = pickWeighted(rows, rnd);
  if (!row) return null;
  const m = makeMod(row, rnd);
  item.mods.push(m);
  return m;
}

/** Remove um modificador removível (não fraturado). Retorna o removido ou null. */
function removeOne(item: CraftItem, rnd: () => number, side?: 1 | 2, lowest = false, onlyDesecrated = false): CraftMod | null {
  const cand = item.mods.filter((m) => !m.fractured && (!side || m.row.gen === side) && (!onlyDesecrated || m.src === 'desecrated'));
  if (!cand.length) return null;
  const m = lowest ? cand.reduce((a, b) => (b.row.lvl < a.row.lvl ? b : a)) : cand[Math.floor(rnd() * cand.length)];
  item.mods.splice(item.mods.indexOf(m), 1);
  return m;
}

export const sideOf = (omens: Omen[]): 1 | 2 | undefined => (omens.some((o) => o.effect === 'sinistral') ? 1 : omens.some((o) => o.effect === 'dextral') ? 2 : undefined);

const LORDS: string[] = ['kurgal', 'amanamu', 'ulaman'];

/** Por que um material não serve agora (null = serve). Não altera o item. */
export function whyNot(item: CraftItem, data: CraftClassData, mat: Material, omen: Omen[]): { key: string; params?: Record<string, string | number> } | null {
  const r = apply(item, data, mat, omen, () => 0.5);
  return r.ok ? null : { key: r.key, params: r.params };
}

/** Aplica o material no item (cópia nova; o original não muda). */
export function apply(src: CraftItem, data: CraftClassData, mat: Material, omens: Omen[], rnd: () => number = Math.random): ApplyResult {
  if (omens.some((o) => !o.actions.includes(mat.action))) return fail('craft.err.omen');
  const has = (e: Omen['effect']): boolean => omens.some((o) => o.effect === e);
  const lordOmen = omens.find((o) => LORDS.includes(o.effect));
  if (src.corrupted) return fail('craft.err.corrupted');
  const item = clone(src);
  const added: CraftMod[] = [];
  const removed: CraftMod[] = [];
  const min = mat.minLvl;
  const side = sideOf(omens);
  switch (mat.action) {
    case 'transmute': {
      if (src.rarity !== 'normal') return fail('craft.err.needNormal');
      item.rarity = 'magic';
      const m = addRandom(item, data, rnd, min);
      if (!m) return fail('craft.err.noPool');
      added.push(m);
      break;
    }
    case 'augment': {
      if (src.rarity !== 'magic') return fail('craft.err.needMagic');
      if (item.mods.length >= 2) return fail('craft.err.full');
      const m = addRandom(item, data, rnd, min);
      if (!m) return fail('craft.err.noPool');
      added.push(m);
      break;
    }
    case 'regal': {
      if (src.rarity !== 'magic') return fail('craft.err.needMagic');
      item.rarity = 'rare';
      const m = addRandom(item, data, rnd, min);
      if (!m) return fail('craft.err.noPool');
      added.push(m);
      break;
    }
    case 'alchemy': {
      if (src.rarity !== 'normal') return fail('craft.err.needNormal');
      item.rarity = 'rare';
      // Com presságio Sinistral/Dextral: 3 modificadores do lado escolhido e 1 do outro (o raro aceita no máximo 3 por lado).
      for (let i = 0; i < 4; i++) {
        const only = side ? (i < 3 ? side : ((side === 1 ? 2 : 1) as 1 | 2)) : undefined;
        const m = addRandom(item, data, rnd, min, only);
        if (!m) return fail('craft.err.noPool');
        added.push(m);
      }
      break;
    }
    case 'exalt': {
      if (src.rarity !== 'rare') return fail('craft.err.needRare');
      const n = has('greater') ? 2 : 1;
      if (item.mods.length + n > totalMax(item)) return fail('craft.err.full');
      for (let i = 0; i < n; i++) {
        if (side && !slotOpen(item, side)) return fail(side === 1 ? 'craft.err.noPrefix' : 'craft.err.noSuffix');
        const m = addRandom(item, data, rnd, min, side, has('homogenising'));
        if (!m) return fail('craft.err.noPool');
        added.push(m);
      }
      break;
    }
    case 'chaos': {
      if (src.rarity !== 'rare') return fail('craft.err.needRare');
      const out = removeOne(item, rnd, side, has('whittling'));
      if (!out) return fail(side ? 'craft.err.noSideMods' : 'craft.err.noRemovable');
      removed.push(out);
      const m = addRandom(item, data, rnd, min);
      if (!m) return fail('craft.err.noPool');
      added.push(m);
      break;
    }
    case 'annul': {
      if (src.rarity === 'normal') return fail('craft.err.needMagicOrRare');
      const n = has('greater') ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const out = removeOne(item, rnd, side, false, has('light'));
        if (!out) return fail(has('light') ? 'craft.err.noDesecrated' : side ? 'craft.err.noSideMods' : 'craft.err.noRemovable');
        removed.push(out);
      }
      if (item.rarity === 'magic' && !item.mods.length) item.rarity = 'normal';
      break;
    }
    case 'divine': {
      if (!item.mods.length) return fail('craft.err.noMods');
      for (const m of item.mods) m.vals = rollValues(m.row, rnd);
      return { ok: true, item, added, removed, rerolled: true };
    }
    case 'fracture': {
      if (src.rarity !== 'rare' || src.mods.length < 4) return fail('craft.err.fractureNeed4');
      if (src.mods.some((m) => m.fractured)) return fail('craft.err.alreadyFractured');
      // Modificador profanado ainda não revelado nunca é fraturado (é o que permite a tech de fratura com 3 linhas).
      const cand = item.mods.filter((x) => !x.unrevealed && !x.fractured);
      if (!cand.length) return fail('craft.err.noRemovable');
      const m = cand[Math.floor(rnd() * cand.length)];
      m.fractured = true;
      return { ok: true, item, added, removed, rerolled: false };
    }
    case 'desecrate': {
      if (src.rarity !== 'rare') return fail('craft.err.needRare');
      if (mat.maxIlvl && src.ilvl > mat.maxIlvl) return fail('craft.err.maxIlvl', { n: mat.maxIlvl });
      if (lordOmen && !['weapon', 'jewellery'].includes(data.group)) return fail('craft.err.omenLord');
      if (has('putrefaction')) {
        // Substitui todos os modificadores por até 6 não revelados e corrompe o item.
        item.mods = [];
        for (const gen of [1, 2, 1, 2, 1, 2] as const) if (slotOpen(item, gen)) added.push(unrevealed(item, gen));
        item.corrupted = true;
        break;
      }
      if (src.mods.some((m) => m.src === 'desecrated')) return fail('craft.err.hasDesecrated');
      const open = ([1, 2] as const).filter((g) => slotOpen(item, g) && (!side || g === side));
      if (!open.length) return fail(side ? (side === 1 ? 'craft.err.noPrefix' : 'craft.err.noSuffix') : 'craft.err.full');
      const gen = open[Math.floor(rnd() * open.length)];
      const u = unrevealed(item, gen);
      if (lordOmen) u.lord = lordOmen.effect;
      if (mat.altered) u.altered = true;
      if (mat.minLvl) u.minLvl = mat.minLvl;
      added.push(u);
      break;
    }
    case 'flux': {
      if (src.rarity === 'normal') return fail('craft.err.needMagicOrRare');
      const f = mat.flux;
      if (!f) return fail('craft.err.noPool');
      const targets = data.mods.filter((r) => r.fam === f.to && r.gen === 2).sort((a, b) => b.lvl - a.lvl);
      const todo = item.mods.filter((m) => f.from.includes(m.row.fam) && !m.fractured);
      if (!todo.length || !targets.length) return fail('craft.err.noResist');
      if (item.mods.some((m) => m.row.fam === f.to)) return fail('craft.err.sameFamily');
      for (const m of todo) {
        if (item.mods.some((x) => x.row.fam === f.to)) break; // o item só pode ter uma resistência desse tipo
        // Mesmo tier da família de origem; o valor mantém a posição dentro da faixa.
        const from = data.mods.filter((r) => r.fam === m.row.fam && r.gen === 2).sort((a, b) => b.lvl - a.lvl);
        const idx = Math.max(0, from.findIndex((r) => r.id === m.row.id));
        const to = targets[Math.min(idx, targets.length - 1)];
        const old = rangesOf(m.row.en)[0];
        const frac = old && old[1] > old[0] ? ((m.vals[0] ?? old[0]) - old[0]) / (old[1] - old[0]) : 0.5;
        const nr = rangesOf(to.en)[0];
        const nm: CraftMod = { uid: newUid(), row: to, vals: nr ? [Math.round(nr[0] + frac * (nr[1] - nr[0]))] : [], src: m.src, fractured: false };
        item.mods.splice(item.mods.indexOf(m), 1, nm);
        removed.push(m);
        added.push(nm);
      }
      break;
    }
    case 'socket': {
      if (src.sockets <= 0) return fail('craft.err.noSockets');
      if (src.socketed.length >= src.sockets) return fail('craft.err.socketsFull');
      if (!mat.socket) return fail('craft.err.noPool');
      if (isBound(mat.socket) && src.socketed.some((s) => s.fam === mat.socket!.fam)) return fail('craft.err.limited');
      item.socketed = [...item.socketed, mat.socket];
      return { ok: true, item, added, removed, rerolled: false };
    }
    case 'essence': {
      const row = mat.row;
      if (!row) return fail('craft.err.noPool');
      const perfect = mat.tier === 'perfect' || mat.tier === 'corrupted' || mat.tier === 'alloy' || !!row.removes;
      if (perfect ? src.rarity !== 'rare' : src.rarity !== 'magic') return fail(perfect ? 'craft.err.needRare' : 'craft.err.needMagic');
      if (item.mods.some((m) => m.row.fam === row.fam)) return fail('craft.err.sameFamily');
      if (row.lvl > item.ilvl) return fail('craft.err.ilvlLow', { n: row.lvl });
      if (perfect) {
        // Se o lado do modificador garantido está cheio, a remoção sai desse lado (senão não caberia).
        const out = removeOne(item, rnd, slotOpen(item, row.gen) ? undefined : row.gen);
        if (!out) return fail('craft.err.noRemovable');
        removed.push(out);
      } else item.rarity = 'rare';
      if (!slotOpen(item, row.gen)) return fail(row.gen === 1 ? 'craft.err.noPrefix' : 'craft.err.noSuffix');
      if (item.mods.filter((m) => m.src === 'essence').length >= essenceMax(item)) return fail(essenceMax(item) > 1 ? 'craft.err.essenceLimitMax' : 'craft.err.essenceLimit');
      const m = makeMod(row, rnd, 'essence');
      item.mods.push(m);
      added.push(m);
      break;
    }
  }
  return { ok: true, item, added, removed, rerolled: false };
}

/** Modificador profanado ainda sem revelar (só ocupa a vaga do lado "gen"). */
function unrevealed(item: CraftItem, gen: 1 | 2): CraftMod {
  const uid = newUid();
  const row: CraftRow = { id: 'unrevealed-' + uid, fam: '__unrevealed_' + uid, gen, lvl: 0, w: 0, tags: [], en: '', pt: '' };
  const m: CraftMod = { uid, row, vals: [], src: 'desecrated', fractured: false, unrevealed: true };
  item.mods.push(m);
  return m;
}

/** Há profanado para revelar? */
export const firstUnrevealed = (item: CraftItem): CraftMod | undefined => item.mods.find((m) => m.unrevealed);

/**
 * As 3 opções da revelação: sorteadas com peso entre os modificadores normais do item (PoE2DB: "Reveal desecrated modifiers
 * may include base modifiers") e os de Abismo, do lado do não revelado, nível do item, famílias que o item ainda não tem e
 * nível mínimo do osso (Ancient). Os de Abismo pesam pouco (peso do PoE2DB), então sem presságio quase só saem normais.
 * Com presságio de lorde (Blackblooded/Liege/Sovereign), uma das opções é desse lorde (o PoE2DB diz "guarantee a random modifier").
 */
export function revealOptions(item: CraftItem, data: CraftClassData, rnd: () => number = Math.random): CraftRow[] {
  const u = firstUnrevealed(item);
  if (!u) return [];
  const fams = new Set(item.mods.map((m) => m.row.fam));
  const other = u.altered ? (data.sources ?? []).filter((s) => s.id === 'otherworldly').flatMap((s) => s.rows) : [];
  const min = u.minLvl ?? 0;
  const ok = (r: CraftRow): boolean => r.w > 0 && r.gen === u.row.gen && r.lvl <= item.ilvl && r.lvl >= min && !fams.has(r.fam);
  const pool = [...data.mods.filter(ok), ...[...data.desecrated, ...other].filter(ok)];
  const out: CraftRow[] = [];
  const take = (from: CraftRow[]) => {
    const row = pickWeighted(
      from.filter((r) => !out.some((o) => o.fam === r.fam)),
      rnd,
    );
    if (row) out.push(row);
  };
  if (u.lord) take(pool.filter((r) => r.lord === u.lord));
  const max = new Set(pool.map((r) => r.fam)).size;
  while (out.length < 3 && out.length < max) take(pool);
  return out;
}

/** Revela: troca o não revelado pela opção escolhida (valores rolados na hora). */
export function reveal(src: CraftItem, row: CraftRow, rnd: () => number = Math.random): { item: CraftItem; added: CraftMod } | null {
  const item = clone(src);
  const u = firstUnrevealed(item);
  if (!u || u.row.gen !== row.gen) return null;
  const m: CraftMod = { uid: newUid(), row, vals: rollValues(row, rnd), src: 'desecrated', fractured: false };
  item.mods.splice(item.mods.indexOf(u), 1, m);
  return { item, added: m };
}

/** Famílias que também podem vir por essência ou profanação (para as etiquetas da pool). */
export function originFamilies(data: CraftClassData): { essence: Set<string>; desecrated: Set<string> } {
  return {
    essence: new Set(data.essences.filter((r) => !r.alloy).map((r) => r.fam + '|' + r.gen)),
    desecrated: new Set(data.desecrated.map((r) => r.fam + '|' + r.gen)),
  };
}

/* ------------------------------------------------------------------ chances (painel de pool) */

export interface PoolGroup {
  fam: string;
  gen: 1 | 2;
  rows: { row: CraftRow; chance: number }[];
  /** Chance da família (soma dos tiers elegíveis) em 0..1. */
  chance: number;
  /** Já está no item. */
  onItem: boolean;
  /** Existe no item e não pode sair de novo. */
  total: number;
}

/**
 * Chances das famílias para a próxima adição de modificador. `opts` reflete o material/presságio escolhido
 * (nível mínimo, só prefixo ou só sufixo). Sem vaga, a chance é 0 e a lista mostra o que existe na pool.
 */
export function poolGroups(item: CraftItem, data: CraftClassData, opts: { minLvl?: number; side?: 1 | 2; rarity?: Rarity } = {}): { groups: PoolGroup[]; totalWeight: number } {
  const elig = eligibleRows(item, data, opts);
  const total = elig.reduce((s, r) => s + r.w, 0);
  const eligSet = new Set(elig);
  const onItem = new Set(item.mods.map((m) => m.row.fam));
  const byKey = new Map<string, PoolGroup>();
  for (const r of data.mods) {
    if (r.w <= 0) continue;
    const k = r.fam + '|' + r.gen;
    let g = byKey.get(k);
    if (!g) byKey.set(k, (g = { fam: r.fam, gen: r.gen, rows: [], chance: 0, onItem: onItem.has(r.fam), total: 0 }));
    const can = eligSet.has(r);
    g.rows.push({ row: r, chance: can && total ? r.w / total : 0 });
    if (can && total) g.chance += r.w / total;
    g.total += r.w;
  }
  for (const g of byKey.values()) g.rows.sort((a, b) => b.row.lvl - a.row.lvl);
  const groups = [...byKey.values()].sort((a, b) => a.gen - b.gen || b.chance - a.chance || b.total - a.total);
  return { groups, totalWeight: total };
}
