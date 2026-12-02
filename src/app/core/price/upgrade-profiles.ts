import type { ParsedItem } from '../item-parser';
import type { DetailedLiveRequest, LiveStatFilter, LiveStatGroup } from '../live-search.service';
import type { PricePlan } from './price-build';
import type { PriceDataService } from './price-data.service';

/** Classe do item (linha "Item Class:") → categoria do site de trade. */
export const CLASS_TO_CATEGORY: Record<string, string> = {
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

export const PSEUDO = {
  ele: 'pseudo.pseudo_total_elemental_resistance',
  chaos: 'pseudo.pseudo_total_chaos_resistance',
  life: 'pseudo.pseudo_total_life',
  mana: 'pseudo.pseudo_total_mana',
  es: 'pseudo.pseudo_total_energy_shield',
  esInc: 'pseudo.pseudo_increased_energy_shield',
  move: 'pseudo.pseudo_increased_movement_speed',
  str: 'pseudo.pseudo_total_strength',
  dex: 'pseudo.pseudo_total_dexterity',
  int: 'pseudo.pseudo_total_intelligence',
};

/** Linhas de resistência: quanto cada uma soma em elemental e em caos. */
export const RES: Record<string, { ele: number; chaos: number }> = {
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

/** Linhas de atributo: quanto cada uma soma em força, destreza e inteligência. */
export const ATTR: Record<string, { str: number; dex: number; int: number }> = {
  '# to strength': { str: 1, dex: 0, int: 0 },
  '# to dexterity': { str: 0, dex: 1, int: 0 },
  '# to intelligence': { str: 0, dex: 0, int: 1 },
  '# to all attributes': { str: 1, dex: 1, int: 1 },
  '# to strength and dexterity': { str: 1, dex: 1, int: 0 },
  '# to strength and intelligence': { str: 1, dex: 0, int: 1 },
  '# to dexterity and intelligence': { str: 0, dex: 1, int: 1 },
};

export type UpgradeProfileId =
  | 'auto'
  | 'phys'
  | 'elem'
  | 'caster'
  | 'dot'
  | 'minion'
  | 'defence'
  | 'speed_crit'
  | 'rarity';

export type UpgradeElement = 'any' | 'fire' | 'cold' | 'lightning' | 'chaos' | 'phys';
export type DefenceTag = 'life' | 'resists' | 'es' | 'ev' | 'ar' | 'speed';

export const DEFENCE_TAGS: readonly DefenceTag[] = ['life', 'resists', 'es', 'ev', 'ar', 'speed'];

export interface UpgradeProfileDef {
  id: UpgradeProfileId;
  icon: string;
  image: string;
  labelKey: string;
  descKey: string;
  elements?: readonly UpgradeElement[];
}

export const UPGRADE_PROFILES: readonly UpgradeProfileDef[] = [
  { id: 'auto', icon: 'spark', image: 'icons/upgrade/auto.png', labelKey: 'upgrade.prof.auto', descKey: 'upgrade.prof.auto.d' },
  { id: 'phys', icon: 'sword', image: 'icons/upgrade/phys.png', labelKey: 'upgrade.prof.phys', descKey: 'upgrade.prof.phys.d' },
  { id: 'elem', icon: 'flame', image: 'icons/upgrade/elem.png', labelKey: 'upgrade.prof.elem', descKey: 'upgrade.prof.elem.d', elements: ['any', 'fire', 'cold', 'lightning'] },
  { id: 'caster', icon: 'star', image: 'icons/upgrade/caster.png', labelKey: 'upgrade.prof.caster', descKey: 'upgrade.prof.caster.d', elements: ['any', 'fire', 'cold', 'lightning', 'chaos', 'phys'] },
  { id: 'dot', icon: 'drop', image: 'icons/upgrade/dot.png', labelKey: 'upgrade.prof.dot', descKey: 'upgrade.prof.dot.d' },
  { id: 'minion', icon: 'skull', image: 'icons/upgrade/minion.png', labelKey: 'upgrade.prof.minion', descKey: 'upgrade.prof.minion.d' },
  { id: 'defence', icon: 'shield', image: 'icons/upgrade/defence.png', labelKey: 'upgrade.prof.defence', descKey: 'upgrade.prof.defence.d' },
  { id: 'speed_crit', icon: 'bolt', image: 'icons/upgrade/speed_crit.png', labelKey: 'upgrade.prof.speed_crit', descKey: 'upgrade.prof.speed_crit.d' },
  { id: 'rarity', icon: 'diamond', image: 'icons/upgrade/rarity.png', labelKey: 'upgrade.prof.rarity', descKey: 'upgrade.prof.rarity.d' },
];

export type StatResolver = Pick<PriceDataService, 'statId'>;

export interface UpgradeRequestInput {
  item?: ParsedItem | null;
  plan?: PricePlan | null;
  category?: string;
  profileId: UpgradeProfileId;
  element?: UpgradeElement;
  defenceTags?: readonly DefenceTag[];
  includeCurrentMods: boolean;
  useCurrentAsMin: boolean;
  ignoreCorrupted: boolean;
  league: string;
  maxPrice?: number | null;
  currency?: string;
  data?: StatResolver;
}

type SlotRule = 'weapon' | 'offweapon' | 'proj' | 'melee' | 'boots' | 'shield' | 'wand_staff' | 'spirit_slot' | 'caster_slot' | 'no_ring';

interface StatSpec {
  keys: string[];
  weight: number;
  types?: string[];
  slot?: SlotRule;
  /** Chave do pseudo equivalente no grupo `keep` (evita duplicação quando `includeCurrentMods` está ativo). */
  pseudoId?: string;
}

const STAT_TYPES = ['explicit', 'implicit', 'fractured', 'crafted', 'desecrated', 'enchant', 'rune'];
const PSEUDO_TYPES = ['pseudo', 'explicit', 'implicit'];
const PROJ_CATS = new Set(['weapon.bow', 'weapon.crossbow', 'weapon.spear', 'armour.quiver', 'accessory.amulet']);
const CASTER_CATS = new Set(['weapon.wand', 'weapon.staff', 'armour.focus']);

function allowSpec(spec: StatSpec, category?: string): boolean {
  const cat = category || '';
  if (!spec.slot || !cat) return true;
  const isWeapon = cat.startsWith('weapon.');
  const isCaster = CASTER_CATS.has(cat);
  const isMelee = isWeapon && !isCaster && cat !== 'weapon.sceptre' && cat !== 'weapon.bow' && cat !== 'weapon.crossbow' && cat !== 'weapon.spear';
  switch (spec.slot) {
    case 'weapon':
      return isWeapon;
    case 'offweapon':
      return !isWeapon;
    case 'proj':
      return PROJ_CATS.has(cat);
    case 'melee':
      return isMelee || cat === 'accessory.amulet';
    case 'boots':
      return cat === 'armour.boots';
    case 'shield':
      return cat === 'armour.shield' || cat === 'armour.buckler';
    case 'wand_staff':
      return cat === 'weapon.wand' || cat === 'weapon.staff';
    case 'spirit_slot':
      return cat === 'weapon.sceptre' || cat === 'armour.chest' || cat === 'accessory.amulet';
    case 'caster_slot':
      return isCaster || cat === 'accessory.amulet';
    case 'no_ring':
      return cat !== 'accessory.ring';
  }
}

const PHYS_SPECS: StatSpec[] = [
  { keys: ['#% increased physical damage'], weight: 2, slot: 'weapon' },
  { keys: ['adds # to # physical damage'], weight: 2, slot: 'weapon' },
  { keys: ['adds # to # physical damage to attacks'], weight: 2, slot: 'offweapon' },
  { keys: ['#% increased attack speed'], weight: 1.5, slot: 'no_ring' },
  { keys: ['# to level of all projectile skills'], weight: 2, slot: 'proj' },
  { keys: ['# to level of all melee skills'], weight: 2, slot: 'melee' },
  { keys: ['# to level of all attack skills'], weight: 2, slot: 'weapon' },
  { keys: ['#% to critical hit chance'], weight: 1.2, slot: 'weapon' },
  { keys: ['#% increased critical hit chance'], weight: 1.2, slot: 'offweapon' },
];

const ELEM_BASE: StatSpec[] = [
  { keys: ['#% increased elemental damage with attacks'], weight: 2, slot: 'no_ring' },
  { keys: ['#% increased attack speed'], weight: 1.5, slot: 'no_ring' },
  { keys: ['# to level of all projectile skills'], weight: 2, slot: 'proj' },
  { keys: ['# to level of all melee skills'], weight: 2, slot: 'melee' },
  { keys: ['# to level of all attack skills'], weight: 2, slot: 'weapon' },
];

function elemSpecs(element: UpgradeElement, category?: string): StatSpec[] {
  const els: ('fire' | 'cold' | 'lightning')[] =
    element === 'fire' || element === 'cold' || element === 'lightning' ? [element] : ['fire', 'cold', 'lightning'];
  const out: StatSpec[] = [];
  for (const el of els) {
    out.push(
      { keys: [`adds # to # ${el} damage`], weight: 2, slot: 'weapon' },
      { keys: [`adds # to # ${el} damage to attacks`], weight: 2, slot: 'offweapon' },
    );
    if (element !== 'any' && (!category || !category.startsWith('weapon.'))) {
      out.push({ keys: [`#% increased ${el} damage`], weight: 1.5, slot: 'offweapon' });
    }
  }
  return [...out, ...ELEM_BASE];
}

function casterSpecs(element: UpgradeElement, category?: string): StatSpec[] {
  const out: StatSpec[] = [
    { keys: ['# to level of all spell skills'], weight: 3, slot: category === 'armour.focus' ? 'wand_staff' : 'caster_slot' },
    { keys: ['#% increased spell damage'], weight: 2, slot: 'no_ring' },
    { keys: ['#% increased cast speed'], weight: 2 },
    {
      keys: category === 'accessory.amulet' ? ['#% increased critical hit chance'] : ['#% increased critical hit chance for spells'],
      weight: 1.3,
    },
  ];
  if (element === 'fire' || element === 'cold' || element === 'lightning' || element === 'chaos' || element === 'phys') {
    const elName = element === 'phys' ? 'physical' : element;
    out.push(
      { keys: [`# to level of all ${elName} spell skills`], weight: 3, slot: 'wand_staff' },
      { keys: [`#% increased ${elName} damage`], weight: 2 },
    );
    if (element !== 'phys') {
      out.push({ keys: [`gain #% of damage as extra ${elName} damage`], weight: 1.5, slot: 'wand_staff' });
    }
  }
  return out;
}

function dotSpecs(item?: ParsedItem | null): StatSpec[] {
  const keys = item ? modLinesOf(item).map((l) => l.key) : [];
  const has = (re: RegExp) => keys.some((k) => re.test(k));
  const out: StatSpec[] = [{ keys: ['#% increased magnitude of damaging ailments you inflict'], weight: 2.5 }];
  if (!keys.length || has(/bleed/)) out.push({ keys: ['#% increased magnitude of bleeding you inflict'], weight: 2 });
  if (!keys.length || has(/poison/)) out.push({ keys: ['#% increased magnitude of poison you inflict'], weight: 2 });
  if (!keys.length || has(/ignite/)) out.push({ keys: ['#% increased ignite magnitude'], weight: 2 });
  if (has(/bleed/)) out.push({ keys: ['#% chance to inflict bleeding on hit'], weight: 1.5 });
  if (has(/poison/)) out.push({ keys: ['#% chance to poison on hit'], weight: 1.5 });
  if (has(/ignite/)) out.push({ keys: ['#% chance to ignite'], weight: 1.5 });
  return out;
}

const MINION_SPECS: StatSpec[] = [
  { keys: ['# to level of all minion skills'], weight: 3 },
  { keys: ['# to spirit'], weight: 2.5, slot: 'spirit_slot' },
  { keys: ['minions deal #% increased damage', 'allies in your presence deal #% increased damage'], weight: 2 },
  { keys: ['minions have #% increased attack and cast speed', 'allies in your presence have #% increased attack speed'], weight: 1.8 },
];

function defenceSpecs(tags: readonly DefenceTag[], category?: string): StatSpec[] {
  const active = new Set<DefenceTag>(
    tags.length ? tags : ['life', 'resists', ...(category === 'armour.boots' || !category ? (['speed'] as const) : [])],
  );
  const out: StatSpec[] = [];
  if (active.has('speed')) out.push({ keys: ['#% increased movement speed'], weight: 2.5, types: PSEUDO_TYPES, slot: 'boots', pseudoId: PSEUDO.move });
  if (active.has('life')) out.push({ keys: ['# total maximum life', '# to maximum life'], weight: 2, types: PSEUDO_TYPES, pseudoId: PSEUDO.life });
  if (active.has('resists')) {
    out.push(
      { keys: ['#% total elemental resistance', '#% to all elemental resistances'], weight: 2, types: PSEUDO_TYPES, pseudoId: PSEUDO.ele },
      { keys: ['#% total to chaos resistance', '#% to chaos resistance'], weight: 1.5, types: PSEUDO_TYPES, pseudoId: PSEUDO.chaos },
    );
  }
  const isAmulet = category === 'accessory.amulet';
  if (active.has('es')) {
    out.push(
      { keys: ['# to maximum energy shield'], weight: 1.5 },
      { keys: [isAmulet ? '#% increased maximum energy shield' : '#% increased energy shield'], weight: 1.5 },
    );
  }
  if (active.has('ev')) {
    out.push({ keys: ['# to evasion rating'], weight: 1.5 }, { keys: ['#% increased evasion rating'], weight: 1.5 });
  }
  if (active.has('ar')) {
    out.push({ keys: ['# to armour'], weight: 1.5 }, { keys: ['#% increased armour'], weight: 1.5 });
  }
  if (active.has('ar') && active.has('ev')) out.push({ keys: ['#% increased armour and evasion'], weight: 1.4 });
  if (active.has('ar') && active.has('es')) out.push({ keys: ['#% increased armour and energy shield'], weight: 1.4 });
  if (active.has('ev') && active.has('es')) out.push({ keys: ['#% increased evasion and energy shield'], weight: 1.4 });
  if (category === 'armour.shield' || category === 'armour.buckler') {
    out.push({ keys: ['#% increased block chance'], weight: 1.5, slot: 'shield' });
  }
  return out;
}

function speedCritSpecs(category?: string): StatSpec[] {
  if (category === 'armour.boots') {
    return [
      { keys: ['#% increased movement speed'], weight: 2.5, types: PSEUDO_TYPES, pseudoId: PSEUDO.move },
      { keys: ['# total maximum life', '# to maximum life'], weight: 1.5, types: PSEUDO_TYPES, pseudoId: PSEUDO.life },
      { keys: ['#% total elemental resistance', '#% to all elemental resistances'], weight: 1.2, types: PSEUDO_TYPES, pseudoId: PSEUDO.ele },
    ];
  }
  if (category && CASTER_CATS.has(category)) {
    return [
      { keys: ['#% increased cast speed'], weight: 2 },
      { keys: ['#% increased critical hit chance for spells'], weight: 2 },
      { keys: ['#% increased critical spell damage bonus'], weight: 1.8 },
    ];
  }
  return [
    { keys: ['#% increased attack speed'], weight: 2, slot: 'no_ring' },
    { keys: ['#% increased skill speed'], weight: 2 },
    { keys: ['#% to critical hit chance', '#% increased critical hit chance'], weight: 2 },
    { keys: ['#% to critical damage bonus', '#% increased critical damage bonus'], weight: 1.8 },
  ];
}

const RARITY_SPECS: StatSpec[] = [
  { keys: ['#% increased rarity of items found'], weight: 3 },
  { keys: ['# total maximum life', '# to maximum life'], weight: 1.2, types: PSEUDO_TYPES, pseudoId: PSEUDO.life },
  { keys: ['#% total elemental resistance', '#% to all elemental resistances'], weight: 1.2, types: PSEUDO_TYPES, pseudoId: PSEUDO.ele },
  { keys: ['#% increased movement speed'], weight: 1.5, types: PSEUDO_TYPES, slot: 'boots', pseudoId: PSEUDO.move },
];

function specsFor(
  profileId: Exclude<UpgradeProfileId, 'auto'>,
  element: UpgradeElement = 'any',
  category?: string,
  defenceTags: readonly DefenceTag[] = [],
  item?: ParsedItem | null,
): StatSpec[] {
  let raw: StatSpec[];
  switch (profileId) {
    case 'phys':
      raw = PHYS_SPECS;
      break;
    case 'elem':
      raw = elemSpecs(element, category);
      break;
    case 'caster':
      raw = casterSpecs(element, category);
      break;
    case 'dot':
      raw = dotSpecs(item);
      break;
    case 'minion':
      raw = MINION_SPECS;
      break;
    case 'defence':
      raw = defenceSpecs(defenceTags, category);
      break;
    case 'speed_crit':
      raw = speedCritSpecs(category);
      break;
    case 'rarity':
      raw = RARITY_SPECS;
      break;
  }
  return raw.filter((s) => allowSpec(s, category));
}

function normLine(text: string): { key: string; values: number[] } {
  const values: number[] = [];
  const key = text
    .replace(/[+-]?\d+(?:\.\d+)?/g, (m) => {
      values.push(parseFloat(m));
      return '#';
    })
    .replace(/\+#/g, '#')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  return { key, values };
}

function modLinesOf(item: ParsedItem): { key: string; value: number | null; isRune: boolean }[] {
  const out: { key: string; value: number | null; isRune: boolean }[] = [];
  for (const m of item.unidentified ? [] : item.mods) {
    const isRune = m.kind === 'rune';
    for (const parts of m.lines) {
      const text = parts.map((p) => p.text ?? p.shown ?? '').join('');
      const { key, values } = normLine(text);
      const val = values.length >= 2 ? (values[0] + values[1]) / 2 : values[0] ?? null;
      out.push({ key, value: val, isRune });
    }
  }
  return out;
}

const numVal = (v: string | undefined): number => {
  const m = /-?\d+(?:[.,]\d+)?/.exec(v ?? '');
  return m ? parseFloat(m[0].replace(',', '.')) : 0;
};

function avgRange(text: string): number {
  let sum = 0;
  for (const m of text.matchAll(/(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)/g)) {
    sum += (parseFloat(m[1]) + parseFloat(m[2])) / 2;
  }
  return sum;
}

interface EquipValues {
  dps: number;
  pdps: number;
  edps: number;
  ar: number;
  ev: number;
  es: number;
  spirit: number;
  fireDps: number;
  coldDps: number;
  lightningDps: number;
}

function extractEquip(item?: ParsedItem | null, plan?: PricePlan | null): EquipValues {
  const out: EquipValues = { dps: 0, pdps: 0, edps: 0, ar: 0, ev: 0, es: 0, spirit: 0, fireDps: 0, coldDps: 0, lightningDps: 0 };
  if (item) {
    const prop = (re: RegExp) => item.properties.find((p) => re.test(p.label))?.value;
    out.ar = numVal(prop(/^Armour$/));
    out.ev = numVal(prop(/^Evasion( Rating)?$/));
    out.es = numVal(prop(/^Energy Shield$/));
    out.spirit = numVal(prop(/^Spirit$/));
    const aps = numVal(prop(/^Attacks per Second$/));
    if (aps > 0) {
      const phys = avgRange(prop(/^Physical Damage$/) ?? '');
      const fire = avgRange(prop(/^Fire Damage$/) ?? '');
      const cold = avgRange(prop(/^Cold Damage$/) ?? '');
      const light = avgRange(prop(/^Lightning Damage$/) ?? '');
      const ele = avgRange(prop(/^Elemental Damage$/) ?? '') || fire + cold + light;
      out.pdps = phys * aps;
      out.edps = ele * aps;
      out.dps = out.pdps + out.edps;
      out.fireDps = fire * aps;
      out.coldDps = cold * aps;
      out.lightningDps = light * aps;
    }
  }
  if (plan) {
    for (const s of plan.stats) {
      if (s.kind !== 'prop' || !s.propKey || s.value == null) continue;
      if (s.propKey === 'ar') out.ar = s.value;
      else if (s.propKey === 'ev') out.ev = s.value;
      else if (s.propKey === 'es') out.es = s.value;
      else if (s.propKey === 'spirit') out.spirit = s.value;
      else if (s.propKey === 'pdps') out.pdps = s.value;
      else if (s.propKey === 'edps') out.edps = s.value;
      else if (s.propKey === 'dps') out.dps = s.value;
    }
  }
  return out;
}

function dominantElement(lines: { key: string; value: number | null }[], eq?: EquipValues): UpgradeElement {
  const scores: Record<'fire' | 'cold' | 'lightning' | 'chaos' | 'phys', number> = {
    fire: eq?.fireDps ?? 0,
    cold: eq?.coldDps ?? 0,
    lightning: eq?.lightningDps ?? 0,
    chaos: 0,
    phys: 0,
  };
  for (const { key } of lines) {
    if (/\bfire\b/.test(key) && !/resistance/.test(key)) scores.fire += 1;
    if (/\bcold\b/.test(key) && !/resistance/.test(key)) scores.cold += 1;
    if (/\blightning\b/.test(key) && !/resistance/.test(key)) scores.lightning += 1;
    if (/\bchaos\b/.test(key) && !/resistance/.test(key)) scores.chaos += 1;
    if (/\bphysical\b/.test(key) && !/reduction|taken/.test(key)) scores.phys += 1;
  }
  const best = (Object.entries(scores) as [keyof typeof scores, number][]).sort((a, b) => b[1] - a[1])[0];
  return best && best[1] > 0 ? best[0] : 'any';
}

/** Detecta tags defensivas relevantes (ES, Evasão, Armadura, Vida, Resists, Velocidade) do item/categoria. */
export function detectDefenceTags(item?: ParsedItem | null, plan?: PricePlan | null, category?: string): DefenceTag[] {
  const cat = category || plan?.category || (item ? CLASS_TO_CATEGORY[item.itemClass] : '') || '';
  if (!item && !plan) {
    return ['life', 'resists', ...(cat === 'armour.boots' || !cat ? (['speed'] as const) : [])];
  }
  const eq = extractEquip(item, plan);
  const tags: DefenceTag[] = [];
  const pseudo = extractPseudoKeep(item, plan);
  if (pseudo.some((p) => p.id === PSEUDO.life)) tags.push('life');
  if (pseudo.some((p) => p.id === PSEUDO.ele || p.id === PSEUDO.chaos)) tags.push('resists');
  if (eq.es > 0) tags.push('es');
  if (eq.ev > 0) tags.push('ev');
  if (eq.ar > 0) tags.push('ar');
  if (cat === 'armour.boots' || pseudo.some((p) => p.id === PSEUDO.move)) tags.push('speed');
  if (!tags.length) tags.push('life', 'resists');
  return tags;
}

/** Escolhe o perfil de melhoria mais adequado analisando classe, propriedades e mods do item. */
export function detectUpgradeProfile(
  item?: ParsedItem | null,
  plan?: PricePlan | null,
  category?: string,
): { profileId: Exclude<UpgradeProfileId, 'auto'>; element?: UpgradeElement; defenceTags?: DefenceTag[] } {
  const cat = category || plan?.category || (item ? CLASS_TO_CATEGORY[item.itemClass] : '') || '';
  const eq = extractEquip(item, plan);
  const lines = item ? modLinesOf(item) : (plan?.stats ?? []).map((s) => ({ key: s.key, value: s.value, isRune: s.tag === 'rune' }));
  const keys = lines.map((l) => l.key);
  const has = (re: RegExp) => keys.some((k) => re.test(k));

  if (cat === 'weapon.sceptre' || has(/level of all minion skills|allies in your presence/)) {
    return { profileId: 'minion' };
  }

  if (cat === 'weapon.wand' || cat === 'weapon.staff' || cat === 'armour.focus') {
    const el = dominantElement(lines, eq);
    return { profileId: 'caster', element: el };
  }

  if ((cat.startsWith('weapon.') || cat === 'armour.quiver') && (eq.dps > 0 || cat === 'armour.quiver' || has(/physical damage|fire damage|cold damage|lightning damage|attack speed|projectile skills|melee skills/))) {
    if (has(/bleeding|poison|ignite|damaging ailments/) && eq.dps === 0 && !has(/adds # to #/)) return { profileId: 'dot' };
    if (eq.edps > eq.pdps || (eq.dps === 0 && has(/fire damage|cold damage|lightning damage|elemental damage with attacks/))) {
      const el = dominantElement(lines, eq);
      return { profileId: 'elem', element: el === 'fire' || el === 'cold' || el === 'lightning' ? el : 'any' };
    }
    return { profileId: 'phys' };
  }

  if (cat.startsWith('armour.')) {
    if (has(/rarity of items found/) && !has(/maximum life|resistance|movement speed/)) return { profileId: 'rarity' };
    return { profileId: 'defence', defenceTags: detectDefenceTags(item, plan, cat) };
  }

  // Anéis, amuletos, cintos, jóias ou item genérico: pontua pelos mods presentes
  const scores: Record<Exclude<UpgradeProfileId, 'auto'>, number> = {
    phys: 0,
    elem: 0,
    caster: 0,
    dot: 0,
    minion: 0,
    defence: 0,
    speed_crit: 0,
    rarity: 0,
  };
  for (const k of keys) {
    if (/level of all minion skills|allies in your presence|# to spirit/.test(k)) scores.minion += 2;
    if (/spell|cast speed/.test(k)) scores.caster += 2;
    if (/bleeding|poison|ignite|ailment/.test(k)) scores.dot += 2;
    if (/physical.*attacks|melee skills/.test(k)) scores.phys += 2;
    if (/(fire|cold|lightning).*attacks|elemental damage with attacks|projectile skills/.test(k)) scores.elem += 2;
    if (/critical|attack speed|cast speed|skill speed/.test(k)) scores.speed_crit += 1.5;
    if (/rarity of items found/.test(k)) scores.rarity += 2;
    if (/maximum life|resistance|energy shield|armour|evasion|movement speed/.test(k)) scores.defence += 1;
  }
  const top = (Object.entries(scores) as [Exclude<UpgradeProfileId, 'auto'>, number][]).sort((a, b) => b[1] - a[1])[0];
  if (top && top[1] > 0) {
    if (top[0] === 'caster') return { profileId: 'caster', element: dominantElement(lines) };
    if (top[0] === 'elem') {
      const el = dominantElement(lines);
      return { profileId: 'elem', element: el === 'fire' || el === 'cold' || el === 'lightning' ? el : 'any' };
    }
    if (top[0] === 'defence') return { profileId: 'defence', defenceTags: detectDefenceTags(item, plan, cat) };
    return { profileId: top[0] };
  }

  return cat.startsWith('weapon.') ? { profileId: 'phys' } : { profileId: 'defence', defenceTags: detectDefenceTags(item, plan, cat) };
}

function extractPseudoKeep(
  item?: ParsedItem | null,
  plan?: PricePlan | null,
): { id: string; text: string; key: string; value: number }[] {
  const sum = { ele: 0, chaos: 0, life: 0, move: 0, str: 0, dex: 0, int: 0 };
  if (item) {
    for (const l of modLinesOf(item)) {
      if (l.isRune || l.value === null) continue;
      const r = RES[l.key];
      const a = ATTR[l.key];
      if (r) {
        if (r.ele) sum.ele += l.value * r.ele;
        if (r.chaos) sum.chaos += l.value * r.chaos;
      } else if (a) {
        if (a.str) sum.str += l.value;
        if (a.dex) sum.dex += l.value;
        if (a.int) sum.int += l.value;
      } else if (l.key === '# to maximum life') sum.life += l.value;
      else if (l.key === '#% increased movement speed') sum.move += l.value;
    }
  } else if (plan) {
    const byId = new Map(plan.stats.filter((s) => s.tag === 'pseudo' && s.value != null).map((s) => [s.tradeId, s.value!]));
    sum.ele = byId.get(PSEUDO.ele) ?? 0;
    sum.chaos = byId.get(PSEUDO.chaos) ?? 0;
    sum.life = byId.get(PSEUDO.life) ?? 0;
    sum.move = byId.get(PSEUDO.move) ?? 0;
    sum.str = byId.get(PSEUDO.str) ?? 0;
    sum.dex = byId.get(PSEUDO.dex) ?? 0;
    sum.int = byId.get(PSEUDO.int) ?? 0;
  }

  // No PoE2, cada Força soma 2 de vida quando o item já tem vida máxima.
  const lifeTotal = item && sum.life > 0 ? sum.life + sum.str * 2 : sum.life;
  const rows: { id: string; text: string; key: string; value: number }[] = [];
  if (sum.ele > 0) rows.push({ id: PSEUDO.ele, text: `+${sum.ele}% total Elemental Resistance`, key: '#% total elemental resistance', value: sum.ele });
  if (sum.chaos > 0) rows.push({ id: PSEUDO.chaos, text: `+${sum.chaos}% total to Chaos Resistance`, key: '#% total to chaos resistance', value: sum.chaos });
  if (lifeTotal > 0) rows.push({ id: PSEUDO.life, text: `+${lifeTotal} total maximum Life`, key: '# total maximum life', value: lifeTotal });
  if (sum.move > 0) rows.push({ id: PSEUDO.move, text: `${sum.move}% increased Movement Speed`, key: '#% increased movement speed', value: sum.move });
  if (sum.str > 0) rows.push({ id: PSEUDO.str, text: `+${sum.str} total to Strength`, key: '# total to strength', value: sum.str });
  if (sum.dex > 0) rows.push({ id: PSEUDO.dex, text: `+${sum.dex} total to Dexterity`, key: '# total to dexterity', value: sum.dex });
  if (sum.int > 0) rows.push({ id: PSEUDO.int, text: `+${sum.int} total to Intelligence`, key: '# total to intelligence', value: sum.int });
  return rows;
}

/** Constrói uma `DetailedLiveRequest` com grupo `weight` enxuto por slot e restrições opcionais do item atual. */
export function buildUpgradeRequest(input: UpgradeRequestInput, data?: StatResolver): DetailedLiveRequest {
  const resolver = data ?? input.data;
  const category =
    input.category ||
    input.plan?.category ||
    (input.item ? CLASS_TO_CATEGORY[input.item.itemClass] : undefined) ||
    undefined;

  const auto = input.profileId === 'auto' ? detectUpgradeProfile(input.item, input.plan, category) : null;
  const profileId = auto ? auto.profileId : (input.profileId as Exclude<UpgradeProfileId, 'auto'>);
  const element = input.element ?? auto?.element ?? 'any';
  const defenceTags = input.defenceTags?.length ? input.defenceTags : (auto?.defenceTags ?? []);

  const statGroups: LiveStatGroup[] = [];
  const keptPseudoIds = new Set<string>();

  if (input.includeCurrentMods && (input.item || input.plan)) {
    const keepFilters: LiveStatFilter[] = [];
    for (const p of extractPseudoKeep(input.item, input.plan)) {
      const hit = resolver?.statId(p.key, ['pseudo']);
      const id = hit?.id ?? p.id;
      keptPseudoIds.add(p.id);
      keptPseudoIds.add(id);
      keepFilters.push({
        id,
        text: hit?.text ?? p.text,
        type: hit?.type ?? 'pseudo',
        min: input.useCurrentAsMin ? Math.floor(p.value) : null,
        max: null,
      });
    }
    if (keepFilters.length) {
      statGroups.push({ id: 'keep', mode: 'and', minCount: 1, maxCount: null, filters: keepFilters });
    }
  }

  const seenIds = new Set<string>();
  const weightFilters: LiveStatFilter[] = [];
  for (const spec of specsFor(profileId, element, category, defenceTags, input.profileId === 'auto' ? input.item : undefined)) {
    if (!resolver) break;
    if (spec.pseudoId && keptPseudoIds.has(spec.pseudoId)) continue;
    const types = spec.types ?? STAT_TYPES;
    for (const key of spec.keys) {
      const hit = resolver.statId(key, types);
      if (!hit || seenIds.has(hit.id) || keptPseudoIds.has(hit.id)) continue;
      seenIds.add(hit.id);
      weightFilters.push({
        id: hit.id,
        text: hit.text,
        type: hit.type,
        min: null,
        max: null,
        weight: spec.weight,
      });
      break;
    }
  }
  if (weightFilters.length) {
    statGroups.push({ id: 'upgrade', mode: 'weight', minCount: 1, maxCount: null, filters: weightFilters });
  }

  const req: DetailedLiveRequest = {
    league: input.league,
    category,
    listing: 'securable',
    collapse: true,
    ...(input.maxPrice != null && input.maxPrice > 0 ? { maxPrice: input.maxPrice } : {}),
    ...(input.currency ? { currency: input.currency } : {}),
    ...(input.ignoreCorrupted ? { corrupted: 'no' as const } : {}),
    statGroups,
  };

  if (input.useCurrentAsMin && (input.item || input.plan)) {
    const eq = extractEquip(input.item, input.plan);
    const minRange = (v: number) => ({ min: Math.floor(v), max: null });
    if (profileId === 'phys' && eq.pdps > 0) req.pdps = minRange(eq.pdps);
    else if (profileId === 'elem' && eq.edps > 0) req.edps = minRange(eq.edps);
    else if (eq.dps > 0 && (profileId === 'speed_crit' || profileId === 'dot' || profileId === 'rarity')) {
      req.dps = minRange(eq.dps);
    }
    const defSet = new Set(defenceTags);
    const wantDef = (t: 'ar' | 'ev' | 'es') => (profileId === 'defence' && defSet.size ? defSet.has(t) : profileId === 'defence' || !!category?.startsWith('armour.'));
    if (eq.ar > 0 && wantDef('ar')) req.ar = minRange(eq.ar);
    if (eq.ev > 0 && wantDef('ev')) req.ev = minRange(eq.ev);
    if (eq.es > 0 && wantDef('es')) req.es = minRange(eq.es);
    if (eq.spirit > 0) req.spirit = minRange(eq.spirit);
  }

  const itemTitle = input.plan?.title || input.item?.base || input.item?.name || category || 'Upgrade';
  const elLabel = (profileId === 'elem' || profileId === 'caster') && element !== 'any' ? ` (${element})` : '';
  req.label = `Upgrade · ${itemTitle} · ${profileId}${elLabel}`;

  return req;
}
