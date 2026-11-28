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
  /** Escondido por padrão (somado num pseudo ou sem utilidade para o preço); aparece em "Ocultos". */
  hidden?: boolean;
}

export interface ItemFilterState {
  /** Pesquisa por base (tipo) em vez de só categoria. */
  byBase: boolean;
  ilvl: { enabled: boolean; min: number | null };
  quality: { enabled: boolean; min: number | null };
  gemLevel: { enabled: boolean; min: number | null };
  tier: { enabled: boolean; min: number | null; max: number | null };
  corrupted: 'any' | 'yes' | 'no';
}

export type PriceMode = 'bulk' | 'search' | 'unsupported';

export interface PricePlan {
  mode: PriceMode;
  /** Nome/base mostrados no cabeçalho. */
  title: string;
  subtitle: string;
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
  /** Quantas linhas do item não foram reconhecidas pelo site. */
  unmatched: string[];
  reason?: string;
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
    return { key: 'prop:' + propKey, kind: 'prop', tradeId: '', propKey, tag: 'property', text, value: v, enabled, min: r.min, max: r.max };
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

export function buildPlan(item: ParsedItem, data: PriceDataService, range: number): PricePlan {
  const rarity = item.rarity;
  const prop = (label: string) => item.properties.find((p) => p.label === label)?.value;
  const stack = /^(\d+)/.exec(prop('Stack Size') ?? '')?.[1];
  const cls = item.itemClass.replace(/s$/, '');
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
    filters: { byBase: false, ilvl: { enabled: false, min: item.itemLevel ?? null }, quality: { enabled: false, min: item.quality ?? null }, gemLevel: { enabled: false, min: null }, tier: { enabled: false, min: null, max: null }, corrupted: 'any' },
    stats: [],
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
      subtitle: lvl ? `Nível ${lvl}` : '',
      filters: { ...base.filters, gemLevel: { enabled: !!lvl && lvl > 1, min: lvl }, quality: { enabled: !!item.quality && item.quality >= 10, min: item.quality ?? null }, corrupted: item.corrupted ? 'yes' : 'no' },
    };
  }

  const isUnique = rarity === 'Unique';
  const isWaystone = base.category === 'map.waystone';
  const tier = Number(/(\d+)/.exec(prop('Waystone Tier') ?? '')?.[1]) || null;
  const plan: PricePlan = { ...base };
  if (item.unidentified) {
    plan.filters.byBase = true;
    plan.reason = 'Item não identificado: busca só pela base.';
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
  }
  plan.canToggleBase = !!plan.baseType && !!plan.category && !isUnique && !isWaystone && !item.unidentified;
  if (isUnique) plan.fixedLabel = plan.baseType ?? '';
  if (!plan.canToggleBase && !plan.fixedLabel) plan.fixedLabel = plan.baseType ?? plan.categoryLabel;
  // Waystone: corrompido não importa para o preço; nos demais, o estado do item.
  plan.filters.corrupted = isWaystone ? 'any' : item.corrupted ? 'yes' : 'no';

  if (!plan.category && !plan.unique && !plan.filters.byBase && !plan.gem) {
    return { ...plan, mode: 'unsupported', reason: `Tipo de item ainda sem suporte (${item.itemClass || '?'}).` };
  }

  // Mods → filtros do site. Como no Exiled Exchange 2, nenhum mod vem marcado: só os pseudo-mods
  // (resistências e vida) e propriedades importantes (defesa pura, dano elemental alto, raridade do waystone).
  const stats: StatFilter[] = [];
  const unmatched: string[] = [];
  for (const mod of item.unidentified ? [] : item.mods) {
    for (const parts of mod.lines) {
      const text = lineText(parts);
      const { key, values } = normalizeStat(text);
      const hit = data.statId(key, typesFor(mod));
      if (!hit) {
        unmatched.push(text);
        continue;
      }
      const v = value(values);
      const r = v === null ? { min: null as number | null, max: null as number | null } : withRange(v, range, bounds(parts));
      // Num waystone os mods (dano extra dos monstros etc.) não definem o preço: ficam ocultos e desligados.
      stats.push({ key, kind: 'stat', tradeId: hit.id, tag: hit.type as StatFilter['tag'], text, value: v, tier: mod.tier, roll: mod.roll, enabled: false, min: r.min, max: r.max, hidden: isWaystone || undefined });
    }
  }
  // Únicos não usam pseudo-mods (o preço depende de cada mod); waystones só usam as propriedades.
  const pseudo = isWaystone || isUnique ? [] : pseudoFilters(stats, range);
  const props = isWaystone ? mapFilters(item, range) : propertyFilters(item, range);
  plan.stats = [...pseudo, ...props, ...stats];
  // Únicos com poucos mods: todos marcados (o preço depende deles).
  if (isUnique) {
    const visible = plan.stats.filter((s) => !s.hidden);
    if (visible.length && visible.length <= 3) for (const s of visible) s.enabled = true;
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
  if (plan.unique) set('type_filters', 'rarity', { option: 'unique' });
  if (f.ilvl.enabled && f.ilvl.min) set('type_filters', 'ilvl', { min: f.ilvl.min });
  if (f.quality.enabled && f.quality.min) set('type_filters', 'quality', { min: f.quality.min });
  if (f.gemLevel.enabled && f.gemLevel.min) set('misc_filters', 'gem_level', { min: f.gemLevel.min });
  if (f.tier.enabled && f.tier.min) set('map_filters', 'map_tier', { min: f.tier.min, ...(f.tier.max ? { max: f.tier.max } : {}) });
  if (f.corrupted !== 'any') set('misc_filters', 'corrupted', { option: f.corrupted === 'yes' ? 'true' : 'false' });
  if (currencyOption) set('trade_filters', 'price', { option: currencyOption });
  set('trade_filters', 'collapse', { option: 'true' });

  const list = (query['stats'] as { filters: unknown[] }[])[0].filters;
  for (const s of plan.stats) {
    if (!s.enabled) continue;
    const value: Record<string, number> = {};
    if (s.min !== null) value['min'] = s.min;
    if (s.max !== null) value['max'] = s.max;
    if (s.kind === 'stat') list.push({ id: s.tradeId, value, disabled: false });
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
