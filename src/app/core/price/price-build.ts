import type { ItemMod, ModPart, ParsedItem } from '../item-parser';
import { normalizeStat, type PriceDataService } from './price-data.service';

/** Classe do item (linha "Item Class:") → categoria do site de trade. */
const CLASS_TO_CATEGORY: Record<string, string> = {
  Helmets: 'armour.helmet',
  'Body Armours': 'armour.chest',
  Gloves: 'armour.gloves',
  Boots: 'armour.boots',
  Shields: 'armour.shield',
  Bucklers: 'armour.buckler',
  Foci: 'armour.focus',
  Quivers: 'armour.quiver',
  Amulets: 'accessory.amulet',
  Rings: 'accessory.ring',
  Belts: 'accessory.belt',
  Wands: 'weapon.wand',
  Sceptres: 'weapon.sceptre',
  Staves: 'weapon.staff',
  Bows: 'weapon.bow',
  Crossbows: 'weapon.crossbow',
  'One Hand Maces': 'weapon.onemace',
  'Two Hand Maces': 'weapon.twomace',
  Quarterstaves: 'weapon.warstaff',
  Spears: 'weapon.spear',
  Flails: 'weapon.flail',
  Daggers: 'weapon.dagger',
  Claws: 'weapon.claw',
  'One Hand Swords': 'weapon.onesword',
  'Two Hand Swords': 'weapon.twosword',
  'One Hand Axes': 'weapon.oneaxe',
  'Two Hand Axes': 'weapon.twoaxe',
  Talismans: 'weapon.talisman',
  Jewels: 'jewel',
  'Life Flasks': 'flask.life',
  'Mana Flasks': 'flask.mana',
  Charms: 'flask.charm',
  Waystones: 'map.waystone',
  Relics: 'sanctum.relic',
  Tablets: 'map.tablet',
  'Skill Gems': 'gem.activegem',
  'Support Gems': 'gem.supportgem',
  'Meta Gems': 'gem.metagem',
};


/** Classe do item → tipo de equipamento usado nos dados de runas. */
const AUG_CATEGORY: Record<string, string> = {
  Staves: 'Staff',
  Quarterstaves: 'Warstaff',
  Foci: 'Focus',
  'Body Armours': 'Body Armour',
};
const AUG_CLASSES = new Set(['Helmets', 'Body Armours', 'Gloves', 'Boots', 'Shields', 'Bucklers', 'Foci', 'Wands', 'Sceptres', 'Staves', 'Bows', 'Crossbows', 'One Hand Maces', 'Two Hand Maces', 'Quarterstaves', 'Spears', 'Flails', 'Daggers', 'Claws', 'One Hand Swords', 'Two Hand Swords', 'One Hand Axes', 'Two Hand Axes', 'Talismans']);
export function augCategoryOf(itemClass: string): string | null {
  if (!AUG_CLASSES.has(itemClass)) return null;
  return AUG_CATEGORY[itemClass] ?? itemClass.replace(/s$/, '');
}

export type Listing = 'securable' | 'available' | 'online' | 'any';

/** Tipo do filtro: modificador do item, propriedade da base (defesa/dano) ou propriedade do waystone. */
export type StatKind = 'stat' | 'prop' | 'map';

export interface StatFilter {
  key: string;
  kind: StatKind;
  /** Id do site para modificadores; vazio nas propriedades. */
  tradeId: string;
  /** Propriedades: chave do filtro do site (ar, ev, es, pdps, edps, map_iir...). */
  propKey?: string;
  tag: 'pseudo' | 'explicit' | 'implicit' | 'fractured' | 'crafted' | 'enchant' | 'rune' | 'desecrated' | 'sanctum' | 'skill' | 'property';
  /** Texto exibido (com os números do item). */
  text: string;
  value: number | null;
  tier?: number;
  /** 0..1: quão alta é a rolagem na faixa do tier. */
  roll?: number;
  enabled: boolean;
  min: number | null;
  max: number | null;
  /** Valor original da propriedade (antes de simular outra qualidade). */
  orig?: number;
  /** Opção escolhida (anoint "Allocates X"). */
  option?: number | string;
  /** Adicionado pelo editor de runas (nome da runa). */
  editor?: string;
  /** Escondido por padrão (somado num pseudo ou sem utilidade para o preço); aparece em "Ocultos". */
  hidden?: boolean;
  /** Origem especial do modificador no item (mostrada como etiqueta): fraturado, craftado, profanado ou de corrupção. */
  origin?: 'fractured' | 'crafted' | 'desecrated' | 'corrupted';
  /**
   * Id do mesmo modificador sem a origem especial (ex.: o "explicit" de um fraturado). Com `anyOrigin` ligado a busca aceita
   * os dois (grupo "count" com mínimo 1): o modificador fraturado OU o normal.
   */
  alt?: string;
  anyOrigin?: boolean;
  /** A linha do item tem faixa de rolagem (valor variável). */
  ranged?: boolean;
  /** Variante do único (ex.: Legacy of Silver do Mageblood): sem número, só existe ou não. */
  variant?: boolean;
}

/** Filtro numérico editável (mínimo e máximo), como os do Exiled Exchange 2. */
export interface NumFilter {
  enabled: boolean;
  min: number | null;
  max: number | null;
}

/** Raridade da busca: exata (normal/mágico/raro) ou "qualquer não único". */
export type RarityOption = 'normal' | 'magic' | 'rare' | 'nonunique' | 'unique';

/** Há quanto tempo o anúncio foi publicado (filtro "indexed" do site). */
export type ListedOption = '' | '1day' | '3days' | '1week' | '2weeks' | '1month' | '2months';

export const LISTED_OPTIONS: ListedOption[] = ['', '1day', '3days', '1week', '2weeks', '1month', '2months'];
/** Moedas aceitas no filtro de preço do site ('' = qualquer). */
export const CURRENCY_OPTIONS = ['', 'exalted', 'chaos', 'divine'];

export interface ItemFilterState {
  /** Pesquisa por base (tipo) em vez de só categoria. */
  byBase: boolean;
  rarity: { enabled: boolean; value: RarityOption };
  ilvl: NumFilter;
  quality: NumFilter;
  gemLevel: NumFilter;
  tier: NumFilter;
  /** Soquetes de runa (filtro rune_sockets). */
  sockets: NumFilter;
  /** Nível exigido (só o máximo conta). */
  reqLevel: NumFilter;
  corrupted: 'any' | 'yes' | 'no';
  /** Corrompido duas vezes ("Twice Corrupted"). */
  twiceCorrupted: 'any' | 'yes';
  /** Esconde itens espelhados. */
  noMirrored: boolean;
  /** Esconde itens santificados. */
  noSanctified: boolean;
  listed: ListedOption;
  currency: string;
}

export type PriceMode = 'bulk' | 'search' | 'unsupported';

export interface PricePlan {
  mode: PriceMode;
  /** Nome/base mostrados no cabeçalho. */
  title: string;
  subtitle: string;
  /** Gema: nível mostrado no lugar do subtítulo (o texto sai do idioma da interface). */
  subtitleLevel?: number;
  rarity: string;
  category: string | null;
  /** Texto da categoria exibido ("Amulet"). */
  categoryLabel: string;
  /** Waystone: sem nome nem nível do item. */
  isWaystone: boolean;
  /** A faixa de cima alterna entre categoria e base (como no Exiled Exchange 2). */
  canToggleBase: boolean;
  /** Texto fixo da faixa quando não alterna (único, gema, waystone). */
  fixedLabel: string;
  /** Único: nome + base. */
  unique: { name: string; type: string } | null;
  /** Gema: nome da gema como base. */
  gem: string | null;
  baseType: string | null;
  /** Moeda/fragmento etc. (mercado de câmbio). */
  bulk: { id: string; text: string; image: string; group: string; stack: number } | null;
  filters: ItemFilterState;
  stats: StatFilter[];
  /** Soquetes de runa: total, já com runa e vazios; `augCategory` é o tipo de equipamento para o editor de runas. */
  sockets: { total: number; empty: number };
  augCategory: string | null;
  /** Único não identificado: nomes possíveis para escolher. */
  candidates: string[];
  /** Qualidade simulada no editor (null = a do item) e a do item. */
  simQuality: number | null;
  itemQuality: number;
  /** Quantas linhas do item não foram reconhecidas pelo site. */
  unmatched: string[];
  /** Item corrompido duas vezes: os modificadores não entram na busca por padrão (o preço vem do tipo do item). */
  statsIgnored?: boolean;
  /** Chave do dicionário (i18n) do motivo; `reasonArg` entra no lugar de {cls}. */
  reason?: string;
  reasonArg?: string;
}

function lineText(parts: ModPart[]): string {
  return parts.map((p) => p.text ?? p.shown ?? '').join('');
}

function typesFor(mod: ItemMod): string[] {
  if (mod.origin === 'fractured') return ['fractured', 'explicit'];
  if (mod.origin === 'crafted') return ['crafted', 'explicit'];
  if (mod.origin === 'desecrated' || mod.kind === 'desecrated') return ['desecrated', 'explicit'];
  if (mod.kind === 'implicit') return ['implicit', 'explicit'];
  if (mod.kind === 'rune') return ['rune', 'implicit'];
  if (mod.kind === 'enchant') return ['enchant'];
  return ['explicit', 'fractured', 'crafted', 'desecrated'];
}

function value(values: number[]): number | null {
  if (!values.length) return null;
  // Como o Exiled Exchange 2: "Adds # to #" usa a média dos dois valores.
  return values.length >= 2 ? (values[0] + values[1]) / 2 : values[0];
}

/** Faixa (mín–máx do tier) da linha, em média quando há dois valores. */
function bounds(parts: ModPart[]): { lo: number; hi: number } | null {
  const ranged = parts.filter((p) => p.value !== undefined && p.min !== undefined && p.max !== undefined);
  if (!ranged.length) return null;
  const avg = (f: (p: ModPart) => number) => ranged.slice(0, 2).reduce((a, p) => a + f(p), 0) / Math.min(2, ranged.length);
  return { lo: avg((p) => p.min!), hi: avg((p) => p.max!) };
}

/**
 * Valor mínimo da busca (como o Exiled Exchange 2): quando a rolagem tem faixa de tier, desce uma fração da faixa
 * (não do valor); sem faixa, desce uma porcentagem do valor. Arredonda para baixo.
 */
export function withRange(v: number, percent: number, b?: { lo: number; hi: number } | null): { min: number; max: number | null } {
  const f = percent / 100;
  if (b && b.hi > b.lo && v > 0) return { min: Math.max(Math.floor(b.lo), Math.floor(v - (b.hi - b.lo) * f)), max: null };
  if (v >= 0) return { min: Math.floor(v * (1 - f)), max: null };
  return { min: Math.floor(v * (1 + f)), max: null };
}

const PSEUDO = {
  ele: 'pseudo.pseudo_total_elemental_resistance',
  chaos: 'pseudo.pseudo_total_chaos_resistance',
  life: 'pseudo.pseudo_total_life',
};

/** Linhas de resistência: quanto cada uma soma em elemental e em caos. */
const RES: Record<string, { ele: number; chaos: number }> = {
  '#% to fire resistance': { ele: 1, chaos: 0 },
  '#% to cold resistance': { ele: 1, chaos: 0 },
  '#% to lightning resistance': { ele: 1, chaos: 0 },
  '#% to all elemental resistances': { ele: 3, chaos: 0 },
  '#% to all resistances': { ele: 3, chaos: 1 },
  '#% to fire and lightning resistances': { ele: 2, chaos: 0 },
  '#% to fire and cold resistances': { ele: 2, chaos: 0 },
  '#% to cold and lightning resistances': { ele: 2, chaos: 0 },
  '#% to chaos resistance': { ele: 0, chaos: 1 },
  '#% to fire and chaos resistances': { ele: 1, chaos: 1 },
  '#% to cold and chaos resistances': { ele: 1, chaos: 1 },
  '#% to lightning and chaos resistances': { ele: 1, chaos: 1 },
};

/**
 * Pseudo-mods como no Exiled Exchange 2: somam resistências e vida num filtro só. Ficam marcados:
 * resistência elemental total, resistência a caos e vida total. Os mods somados saem da lista (ficam em "Ocultos").
 */
function pseudoFilters(stats: StatFilter[], range: number): StatFilter[] {
  let ele = 0;
  let chaos = 0;
  let life = 0;
  let eleSrc: StatFilter[] = [];
  let chaosSrc: StatFilter[] = [];
  let lifeSrc: StatFilter[] = [];
  for (const s of stats) {
    if (s.kind !== 'stat' || s.value === null || s.tag === 'rune') continue;
    const r = RES[s.key];
    if (r) {
      if (r.ele) {
        ele += s.value * r.ele;
        eleSrc.push(s);
      }
      if (r.chaos) {
        chaos += s.value * r.chaos;
        chaosSrc.push(s);
      }
    } else if (s.key === '# to maximum life') {
      life += s.value;
      lifeSrc.push(s);
    }
  }
  const out: StatFilter[] = [];
  const push = (id: string, text: string, v: number, src: StatFilter[]) => {
    const r = withRange(v, range);
    out.push({ key: id, kind: 'stat', tradeId: id, tag: 'pseudo', text, value: v, enabled: true, min: r.min, max: r.max });
    for (const x of src) x.hidden = true;
  };
  if (ele > 0) push(PSEUDO.ele, `+${ele}% total Elemental Resistance`, ele, eleSrc);
  if (chaos > 0) push(PSEUDO.chaos, `+${chaos}% total to Chaos Resistance`, chaos, chaosSrc);
  if (life > 0) push(PSEUDO.life, `+${life} total maximum Life`, life, lifeSrc);
  eleSrc = chaosSrc = lifeSrc = [];
  return out;
}

const num = (v: string | undefined): number | null => {
  const m = /-?\d+(?:[.,]\d+)?/.exec(v ?? '');
  return m ? parseFloat(m[0].replace(',', '.')) : null;
};

/** "10-20" → média. */
function avgRange(text: string): number {
  const m = [...text.matchAll(/(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)/g)];
  return m.reduce((a, x) => a + (parseFloat(x[1]) + parseFloat(x[2])) / 2, 0);
}

/** Propriedades da base: defesa (armaduras) e dano por segundo (armas), como o Exiled Exchange 2. */
function propertyFilters(item: ParsedItem, range: number): StatFilter[] {
  const out: StatFilter[] = [];
  const prop = (re: RegExp) => item.properties.find((p) => re.test(p.label))?.value;
  const mk = (propKey: string, text: string, v: number, enabled: boolean): StatFilter => {
    const r = withRange(v, range);
    return { key: 'prop:' + propKey, kind: 'prop', tradeId: '', propKey, tag: 'property', text, value: v, orig: v, enabled, min: r.min, max: r.max };
  };
  const ar = num(prop(/^Armour$/));
  const ev = num(prop(/^Evasion( Rating)?$/));
  const es = num(prop(/^Energy Shield$/));
  const defences = [ar, ev, es].filter((x): x is number => !!x && x > 0);
  if (defences.length) {
    const single = defences.length === 1;
    if (ar) out.push(mk('ar', `Armour: ${ar}`, ar, single));
    if (ev) out.push(mk('ev', `Evasion: ${ev}`, ev, single));
    if (es) out.push(mk('es', `Energy Shield: ${es}`, es, single));
  }
  const aps = num(prop(/^Attacks per Second$/));
  if (aps) {
    const phys = avgRange(prop(/^Physical Damage$/) ?? '');
    const ele = avgRange(prop(/^Elemental Damage$/) ?? '') || ['Fire', 'Cold', 'Lightning'].reduce((a, e) => a + avgRange(prop(new RegExp(`^${e} Damage$`)) ?? ''), 0);
    const pdps = phys * aps;
    const edps = ele * aps;
    const dps = pdps + edps;
    if (dps > 0) {
      if (edps > 0) out.push(mk('edps', `Elemental DPS: ${edps.toFixed(1)}`, edps, edps / dps >= 0.15));
      if (pdps > 0) out.push(mk('pdps', `Physical DPS: ${pdps.toFixed(1)}`, pdps, pdps / dps >= 0.67));
    }
  }
  return out;
}

/** Propriedades do waystone → filtros do site (item rarity, monster rarity...). */
const MAP_PROPS: { label: RegExp; key: string; text: string; on: boolean }[] = [
  { label: /^Item Rarity$/, key: 'map_iir', text: 'Item Rarity', on: true },
  { label: /^(Monster )?Pack Size$/, key: 'map_packsize', text: 'Pack Size', on: false },
  { label: /^Monster Rarity$/, key: 'map_rare_monsters', text: 'Monster Rarity', on: true },
  { label: /^Monster Effectiveness$/, key: 'map_magic_monsters', text: 'Monster Effectiveness', on: false },
  { label: /^Waystone Drop Chance$/, key: 'map_bonus', text: 'Waystone Drop Chance', on: false },
  { label: /^Revives Available$/, key: 'map_revives', text: 'Revives Available', on: false },
];

function mapFilters(item: ParsedItem, range: number): StatFilter[] {
  const out: StatFilter[] = [];
  for (const m of MAP_PROPS) {
    const p = item.properties.find((x) => m.label.test(x.label));
    const v = num(p?.value);
    if (v === null || v <= 0) continue;
    const r = withRange(v, range);
    out.push({ key: 'map:' + m.key, kind: 'map', tradeId: '', propKey: m.key, tag: 'property', text: `${m.text}: ${p!.value.replace(/^\+/, '')}`, value: v, enabled: m.on, min: r.min, max: r.max });
  }
  return out;
}

/** Soma dos "#% increased X" do item que valem para a defesa/dano `kind`. */
function increasedFor(item: ParsedItem, kind: 'ar' | 'ev' | 'es' | 'pdps'): number {
  const names: Record<string, string[]> = {
    ar: ['armour', 'armour and evasion', 'armour and energy shield'],
    ev: ['evasion rating', 'evasion', 'armour and evasion', 'evasion and energy shield'],
    es: ['energy shield', 'armour and energy shield', 'evasion and energy shield'],
    pdps: ['physical damage'],
  };
  let sum = 0;
  for (const m of item.mods) {
    for (const parts of m.lines) {
      const mm = /^(\d+)% increased (.+)$/i.exec(lineText(parts).replace(/^\+/, '').trim());
      if (mm && names[kind].includes(mm[2].toLowerCase().trim())) sum += Number(mm[1]);
    }
  }
  return sum;
}

/**
 * Editor de qualidade: recalcula defesas e dano físico por segundo para outra qualidade
 * (base = total / (1 + (qualidade + % aumentado)); novo = base * (1 + (nova + % aumentado))).
 */
export function applyQuality(plan: PricePlan, item: ParsedItem, quality: number | null, range: number): PricePlan {
  const oldQ = item.quality ?? 0;
  const newQ = quality ?? oldQ;
  const stats = plan.stats.map((s) => {
    if (s.kind !== 'prop' || !s.propKey || s.orig === undefined || !['ar', 'ev', 'es', 'pdps'].includes(s.propKey)) return s;
    const inc = increasedFor(item, s.propKey as 'ar' | 'ev' | 'es' | 'pdps');
    const v = s.orig * ((100 + newQ + inc) / (100 + oldQ + inc));
    const r = withRange(v, range);
    const label = s.text.split(':')[0];
    const shown = s.propKey === 'pdps' ? v.toFixed(1) : String(Math.round(v));
    return { ...s, value: v, text: `${label}: ${shown}`, min: r.min, max: r.max };
  });
  return { ...plan, stats, simQuality: quality === null || newQ === oldQ ? null : newQ };
}

export function buildPlan(item: ParsedItem, data: PriceDataService, range: number): PricePlan {
  const rarity = item.rarity;
  const prop = (label: string) => item.properties.find((p) => p.label === label)?.value;
  const stack = /^(\d+)/.exec(prop('Stack Size') ?? '')?.[1];
  const cls = item.itemClass.replace(/s$/, '');
  const socketCount = (item.sockets?.match(/S/g) ?? []).length;
  const nf = (v: number | null | undefined, enabled = false): NumFilter => ({ enabled: enabled && !!v, min: v ?? null, max: null });
  const base: PricePlan = {
    mode: 'search',
    title: item.name || item.base,
    subtitle: item.name && item.base ? item.base : '',
    rarity,
    category: CLASS_TO_CATEGORY[item.itemClass] ?? null,
    categoryLabel: cls,
    isWaystone: false,
    canToggleBase: false,
    fixedLabel: '',
    unique: null,
    gem: null,
    baseType: item.base || null,
    bulk: null,
    filters: {
      byBase: false,
      rarity: { enabled: false, value: rarity === 'Normal' ? 'normal' : rarity === 'Magic' ? 'magic' : 'nonunique' },
      ilvl: nf(item.itemLevel),
      quality: nf(item.quality),
      gemLevel: nf(null),
      tier: nf(null),
      sockets: nf(socketCount || null),
      reqLevel: { enabled: false, min: null, max: item.levelReq ?? null },
      corrupted: 'any',
      twiceCorrupted: 'any',
      noMirrored: rarity === 'Normal' || rarity === 'Magic' || rarity === 'Rare',
      noSanctified: rarity === 'Normal' || rarity === 'Magic' || rarity === 'Rare',
      listed: '',
      currency: '',
    },
    stats: [],
    sockets: { total: socketCount, empty: Math.max(0, socketCount - item.mods.filter((m) => m.kind === 'rune').length) },
    augCategory: augCategoryOf(item.itemClass),
    candidates: [],
    simQuality: null,
    itemQuality: item.quality ?? 0,
    unmatched: [],
  };

  // Moedas, fragmentos, essências...: mercado de câmbio.
  const cur = (item.name && data.currency(item.name)) || (item.base && data.currency(item.base)) || undefined;
  const stackable = !!stack || rarity === 'Currency' || /Currency|Fragments|Omens|Essences|Runes|Soul Cores|Uncut|Idols|Abyss|Delirium|Breach|Ritual|Expedition|Verisium|Vaal/i.test(item.itemClass);
  if (cur && stackable && rarity !== 'Gem' && !/Gems$/.test(item.itemClass)) {
    return { ...base, mode: 'bulk', title: cur.text, subtitle: stack ? `x${stack}` : '', bulk: { id: cur.id, text: cur.text, image: cur.image, group: cur.group, stack: Number(stack) || 1 } };
  }

  // Gemas
  if (rarity === 'Gem' || /Gems$/.test(item.itemClass)) {
    const lvl = Number(/^(\d+)/.exec(prop('Level') ?? '')?.[1]) || null;
    return {
      ...base,
      gem: item.name,
      fixedLabel: cls,
      baseType: null,
      subtitle: '',
      subtitleLevel: lvl ?? undefined,
      filters: { ...base.filters, gemLevel: nf(lvl, !!lvl && lvl > 1), quality: nf(item.quality, !!item.quality && item.quality >= 10), corrupted: item.corrupted ? 'yes' : 'no', noMirrored: false, noSanctified: false },
    };
  }

  const isUnique = rarity === 'Unique';
  const isWaystone = base.category === 'map.waystone';
  const tier = Number(/(\d+)/.exec(prop('Waystone Tier') ?? '')?.[1]) || null;
  const plan: PricePlan = { ...base };
  if (item.unidentified) {
    plan.filters.byBase = true;
    plan.reason = 'price.r.unidentified';
    if (rarity === 'Unique') plan.candidates = data.uniquesOf(item.base || item.name);
  } else if (isUnique) {
    plan.unique = { name: item.name, type: item.base };
    plan.category = null;
  } else if (rarity === 'Normal') {
    plan.filters.byBase = true;
  }
  if (isWaystone) {
    plan.isWaystone = true;
    plan.title = tier ? `Waystone (Tier ${tier})` : 'Waystone';
    plan.subtitle = '';
    plan.fixedLabel = `${plan.categoryLabel}`;
  }
  if (isWaystone && tier) {
    plan.filters.tier = { enabled: true, min: tier, max: tier };
    plan.filters.byBase = false;
    plan.filters.noMirrored = false;
    plan.filters.noSanctified = false;
  }
  if (isUnique) {
    plan.filters.noMirrored = false;
    plan.filters.noSanctified = false;
  }
  // Normal: a raridade exata já vem ligada (só ele aceita Chance Orb, como no Exiled Exchange 2).
  if (rarity === 'Normal' && !isWaystone) plan.filters.rarity.enabled = true;
  plan.canToggleBase = !!plan.baseType && !!plan.category && !isUnique && !isWaystone && !item.unidentified;
  if (isUnique) plan.fixedLabel = plan.baseType ?? '';
  if (!plan.canToggleBase && !plan.fixedLabel) plan.fixedLabel = plan.baseType ?? plan.categoryLabel;
  // Waystone: corrompido não importa para o preço; nos demais, o estado do item.
  plan.filters.corrupted = isWaystone ? 'any' : item.corrupted ? 'yes' : 'no';
  plan.filters.twiceCorrupted = !isWaystone && item.twiceCorrupted ? 'yes' : 'any';

  if (!plan.category && !plan.unique && !plan.filters.byBase && !plan.gem) {
    return { ...plan, mode: 'unsupported', reason: 'price.r.unsupported', reasonArg: item.itemClass || '?' };
  }

  // Mods → filtros do site. Como no Exiled Exchange 2, nenhum mod vem marcado: só os pseudo-mods
  // (resistências e vida) e propriedades importantes (defesa pura, dano elemental alto, raridade do waystone).
  const stats: StatFilter[] = [];
  const unmatched: string[] = [];
  for (const mod of item.unidentified ? [] : item.mods) {
    for (const parts of mod.lines) {
      const text = lineText(parts);
      const { key, values } = normalizeStat(text);
      const opt = data.optionStat(text, typesFor(mod));
      if (opt) {
        stats.push({ key: 'opt:' + text, kind: 'stat', tradeId: opt.id, tag: opt.type as StatFilter['tag'], text, value: null, option: opt.option, enabled: opt.type === 'enchant', min: null, max: null });
        continue;
      }
      const hit = data.statId(key, typesFor(mod));
      if (!hit) {
        unmatched.push(text);
        continue;
      }
      // Linha repetida sem número (ex.: dois "Legacy of Silver" do Mageblood): um filtro só.
      if (values.length === 0 && stats.some((x) => x.tradeId === hit.id)) continue;
      const v = value(values);
      const b = bounds(parts);
      const r = v === null ? { min: null as number | null, max: null as number | null } : withRange(v, range, b);
      // Origem especial (fraturado, craftado, profanado) ou melhoria de corrupção: etiqueta e, se houver, o id "normal" do mesmo mod.
      const origin: StatFilter['origin'] =
        hit.type === 'fractured' ? 'fractured' : hit.type === 'crafted' ? 'crafted' : hit.type === 'desecrated' ? 'desecrated' : hit.type === 'enchant' && mod.origin === 'corrupted' ? 'corrupted' : undefined;
      const alt = origin === 'fractured' || origin === 'crafted' || origin === 'desecrated' ? (data.statId(key, ['explicit'])?.id ?? undefined) : undefined;
      // Num waystone os mods (dano extra dos monstros etc.) não definem o preço: ficam ocultos e desligados.
      stats.push({
        key,
        kind: 'stat',
        tradeId: hit.id,
        tag: hit.type as StatFilter['tag'],
        text,
        value: v,
        tier: mod.tier,
        roll: mod.roll,
        enabled: false,
        min: r.min,
        max: r.max,
        hidden: isWaystone || undefined,
        origin,
        alt: alt && alt !== hit.id ? alt : undefined,
        anyOrigin: false,
        ranged: !!b && b.hi > b.lo,
        variant: isUnique && values.length === 0 && /^legacy of /i.test(text) ? true : undefined,
      });
    }
  }
  // Únicos não usam pseudo-mods (o preço depende de cada mod); waystones só usam as propriedades.
  const pseudo = isWaystone || isUnique ? [] : pseudoFilters(stats, range);
  const props = isWaystone ? mapFilters(item, range) : propertyFilters(item, range);
  plan.stats = [...pseudo, ...props, ...stats];
  // Únicos: marcamos os modificadores de valor variável (o que diferencia um do outro) e as variantes (Legacy of Silver...);
  // os de valor fixo e as runas não mudam o preço. Poucos mods e nenhum variável: todos marcados.
  if (isUnique) {
    const visible = plan.stats.filter((s) => !s.hidden && s.kind === 'stat' && s.tag !== 'rune');
    for (const s of visible) s.enabled = !!s.ranged || !!s.variant;
    if (!visible.some((s) => s.enabled) && visible.length && visible.length <= 3) for (const s of visible) s.enabled = true;
  }
  // Melhoria de corrupção: faz parte do preço (como no Exiled Exchange 2 e no PoE Overlay II).
  for (const s of plan.stats) if (s.origin === 'corrupted' && !isWaystone) s.enabled = true;
  // Corrompido duas vezes: o preço vem do tipo do item; nenhum modificador entra por padrão (dá para ligar à mão).
  if (item.twiceCorrupted) {
    plan.statsIgnored = true;
    for (const s of plan.stats) if (s.kind === 'stat') s.enabled = false;
  }
  plan.unmatched = unmatched;
  return plan;
}

const STATUS: Record<Listing, string> = { securable: 'securable', available: 'available', online: 'online', any: 'any' };

/** Corpo do POST /api/trade2/search, igual ao do Exiled Exchange 2. */
export function buildSearchQuery(plan: PricePlan, listing: Listing, currencyOption?: string): unknown {
  const filters: Record<string, { filters: Record<string, unknown> }> = {};
  const set = (group: string, key: string, value: unknown) => {
    (filters[group] ??= { filters: {} }).filters[key] = value;
  };
  const query: Record<string, unknown> = { status: { option: STATUS[listing] }, stats: [{ type: 'and', filters: [] as unknown[] }], filters };
  const f = plan.filters;
  if (plan.unique) {
    query['name'] = plan.unique.name;
    query['type'] = plan.unique.type;
  } else if (plan.gem) {
    query['type'] = plan.gem;
  } else if (f.byBase && plan.baseType) {
    query['type'] = plan.baseType;
  } else if (plan.category) {
    set('type_filters', 'category', { option: plan.category });
  }
  const range = (v: NumFilter, withMax = true): Record<string, number> => {
    const r: Record<string, number> = {};
    if (v.min) r['min'] = v.min;
    if (withMax && v.max) r['max'] = v.max;
    return r;
  };
  if (plan.unique) set('type_filters', 'rarity', { option: 'unique' });
  else if (f.rarity.enabled) set('type_filters', 'rarity', { option: f.rarity.value });
  const setRange = (group: string, key: string, v: NumFilter): void => {
    const r = range(v);
    if (v.enabled && Object.keys(r).length) set(group, key, r);
  };
  setRange('type_filters', 'ilvl', f.ilvl);
  setRange('type_filters', 'quality', f.quality);
  setRange('equipment_filters', 'rune_sockets', f.sockets);
  if (f.reqLevel.enabled && f.reqLevel.max) set('req_filters', 'lvl', { max: f.reqLevel.max });
  setRange('misc_filters', 'gem_level', f.gemLevel);
  setRange('map_filters', 'map_tier', f.tier);
  if (f.corrupted !== 'any') set('misc_filters', 'corrupted', { option: f.corrupted === 'yes' ? 'true' : 'false' });
  if (f.twiceCorrupted === 'yes' && f.corrupted === 'yes') set('misc_filters', 'twice_corrupted', { option: 'true' });
  if (f.noMirrored) set('misc_filters', 'mirrored', { option: 'false' });
  if (f.noSanctified && f.corrupted !== 'yes') set('misc_filters', 'sanctified', { option: 'false' });
  const cur = f.currency || currencyOption;
  if (cur) set('trade_filters', 'price', { option: cur });
  if (f.listed) set('trade_filters', 'indexed', { option: f.listed });
  set('trade_filters', 'collapse', { option: 'true' });

  const list = (query['stats'] as { filters: unknown[] }[])[0].filters;
  for (const s of plan.stats) {
    if (!s.enabled) continue;
    const value: Record<string, number | string> = {};
    if (s.option !== undefined) value['option'] = s.option;
    if (s.min !== null) value['min'] = s.min;
    if (s.max !== null) value['max'] = s.max;
    if (s.kind === 'stat' && s.anyOrigin && s.alt) {
      // Fraturado/craftado/profanado OU normal: grupo "count" com pelo menos um.
      (query['stats'] as unknown[]).push({ type: 'count', value: { min: 1 }, filters: [{ id: s.tradeId, value, disabled: false }, { id: s.alt, value, disabled: false }] });
    } else if (s.kind === 'stat') list.push({ id: s.tradeId, value, disabled: false });
    else if (s.kind === 'prop') set('equipment_filters', s.propKey!, value);
    else set('map_filters', s.propKey!, value);
  }
  return { query, sort: { price: 'asc' } };
}

/** Corpo do POST /api/trade2/exchange (mercado de câmbio). */
export function buildExchangeQuery(want: string, have: string[], listing: Listing, minimum?: number): unknown {
  return {
    engine: 'new',
    query: { status: { option: listing === 'any' ? 'any' : 'online' }, have, want: [want], ...(minimum ? { minimum } : {}) },
    sort: { have: 'asc' },
  };
}
