/**
 * Gerador de regex de vendedor (busca do PoE2: Ctrl+F no vendedor/baú).
 * Sintaxe do jogo: termos entre aspas; "a|b" = OU; termos separados por espaço = E; aceita regex.
 * Os padrões são trechos curtos do texto que o jogo mostra no item (cliente em inglês).
 */
import { SEARCH_LIMIT } from './regex';

export interface VendorOption {
  id: string;
  /** Nome em inglês (como no jogo) */
  en: string;
  /** Nome em português */
  pt: string;
  pattern: string;
}

export interface VendorGroup {
  id: string;
  pt: string;
  en: string;
  options: VendorOption[];
}

const o = (id: string, en: string, pt: string, pattern: string): VendorOption => ({ id, en, pt, pattern });

/** Classes de item vendidas na campanha. O padrão "s: xx" casa com "Item Class: Xx...". */
export const VENDOR_CLASSES: VendorGroup[] = [
  {
    id: 'armour',
    en: 'Armour',
    pt: 'Armaduras',
    options: [
      o('helmets', 'Helmets', 'Elmos', 's: he'),
      o('body', 'Body Armours', 'Peitorais', 's: bod'),
      o('gloves', 'Gloves', 'Luvas', 's: gl'),
      o('boots', 'Boots', 'Botas', 's: boo'),
    ],
  },
  {
    id: 'offhand',
    en: 'Off-hand',
    pt: 'Mão secundária',
    options: [
      o('shields', 'Shields', 'Escudos', 's: sh'),
      o('bucklers', 'Bucklers', 'Broquéis', 's: bu'),
      o('foci', 'Foci', 'Focos', 's: fo'),
      o('quivers', 'Quivers', 'Aljavas', 's: qui'),
    ],
  },
  {
    id: 'weapon1h',
    en: 'One-handed weapons',
    pt: 'Armas de uma mão',
    options: [
      o('wands', 'Wands', 'Varinhas', 's: wa'),
      o('sceptres', 'Sceptres', 'Cetros', 's: sc'),
      o('swords1', 'One Hand Swords', 'Espadas de Uma Mão', 's: one hand sw'),
      o('axes1', 'One Hand Axes', 'Machados de Uma Mão', 's: one hand ax'),
      o('maces1', 'One Hand Maces', 'Maças de Uma Mão', 's: one hand m'),
      o('spears', 'Spears', 'Lanças', 's: spe'),
      o('claws', 'Claws', 'Garras', 's: cl'),
      o('daggers', 'Daggers', 'Adagas', 's: da'),
      o('flails', 'Flails', 'Manguais', 's: fl'),
    ],
  },
  {
    id: 'weapon2h',
    en: 'Two-handed weapons',
    pt: 'Armas de duas mãos',
    options: [
      o('bows', 'Bows', 'Arcos', 's: bow'),
      o('crossbows', 'Crossbows', 'Bestas', 's: cr'),
      o('staves', 'Staves', 'Cajados', 's: st'),
      o('qstaves', 'Quarterstaves', 'Bastões', 's: qua'),
      o('swords2', 'Two Hand Swords', 'Espadas de Duas Mãos', 's: two hand sw'),
      o('axes2', 'Two Hand Axes', 'Machados de Duas Mãos', 's: two hand ax'),
      o('maces2', 'Two Hand Maces', 'Maças de Duas Mãos', 's: two hand m'),
      o('talismans', 'Talismans', 'Talismãs', 's: ta'),
      o('traps', 'Traps', 'Armadilhas', 's: tra'),
    ],
  },
  {
    id: 'jewellery',
    en: 'Jewellery',
    pt: 'Acessórios',
    options: [o('amulets', 'Amulets', 'Amuletos', 's: am'), o('rings', 'Rings', 'Anéis', 's: ri'), o('belts', 'Belts', 'Cintos', 's: be')],
  },
];

/** Grupos de propriedade/modificador. Cada grupo vira um termo (OU dentro, E entre grupos). */
export const VENDOR_GROUPS: VendorGroup[] = [
  {
    id: 'rarity',
    en: 'Rarity',
    pt: 'Raridade',
    options: [o('rare', 'Rare', 'Raro', 'y: r'), o('magic', 'Magic', 'Mágico', 'y: m'), o('normal', 'Normal', 'Normal', 'y: n')],
  },
  {
    id: 'defence',
    en: 'Base defence',
    pt: 'Defesa da base',
    options: [
      o('ar', 'Armour', 'Armadura', '^armo'),
      o('ev', 'Evasion Rating', 'Evasão', '^eva'),
      o('es', 'Energy Shield', 'Escudo de Energia', '^ene'),
    ],
  },
  {
    id: 'props',
    en: 'Additional features',
    pt: 'Características adicionais',
    options: [
      o('sockets', 'Sockets', 'Soquetes', 'ts: s'),
      o('quality', 'Quality', 'Qualidade', 'y: \\+'),
    ],
  },
  {
    id: 'res',
    en: 'Resistances',
    pt: 'Resistências',
    options: [
      o('fire', 'Fire Resistance', 'Resist. a fogo', 're res'),
      o('cold', 'Cold Resistance', 'Resist. a gelo', 'ld res'),
      o('light', 'Lightning Resistance', 'Resist. a raio', 'ng res'),
      o('chaos', 'Chaos Resistance', 'Resist. a caos', 'os res'),
      o('allres', 'All Elemental Resistances', 'Todas as resist. elementais', 'l ele'),
    ],
  },
  {
    id: 'defmods',
    en: 'Life, Mana & Spirit',
    pt: 'Vida, Mana e Spirit',
    options: [
      o('life', 'Maximum Life', 'Vida máxima', 'm life'),
      o('mana', 'Maximum Mana', 'Mana máxima', 'm mana'),
      o('esmod', 'Maximum Energy Shield', 'Escudo de energia máximo', 'm ene'),
      o('spirit', '+# to Spirit', '+# de Espírito', 'o spi'),
    ],
  },
  {
    id: 'other',
    en: 'Other',
    pt: 'Outros',
    options: [o('rarity', 'Increased Rarity of Items', 'Raridade de itens', 'd rari')],
  },
  {
    id: 'damage',
    en: 'Damage',
    pt: 'Dano',
    options: [
      o('flatphys', 'Adds Physical Damage', 'Dano físico adicional', 'adds.*phy'),
      o('flatele', 'Adds Elemental Damage', 'Dano elemental adicional', 'adds.*(fi|co|li)'),
      o('flatfire', 'Adds Fire Damage', 'Dano de fogo adicional', 'adds.*fire'),
      o('flatcold', 'Adds Cold Damage', 'Dano de gelo adicional', 'adds.*cold'),
      o('flatlight', 'Adds Lightning Damage', 'Dano de raio adicional', 'adds.*lig'),
      o('incphys', 'Increased Physical Damage', 'Dano físico aumentado', 'd phy'),
      o('spelldmg', 'Spell Damage', 'Dano de feitiço', 'ell da'),
    ],
  },
  {
    id: 'speed',
    en: 'Speed & critical',
    pt: 'Velocidade e crítico',
    options: [
      o('aspd', 'Attack Speed', 'Velocidade de ataque', 'ck sp'),
      o('cspd', 'Cast Speed', 'Velocidade de conjuração', 'st sp'),
      o('crit', 'Critical Hit Chance', 'Chance de acerto crítico', 'l hit c'),
    ],
  },
  {
    id: 'skills',
    en: '+# to level of skills',
    pt: '+# nível de habilidades',
    options: [
      o('anyskill', 'Any skills', 'Qualquer habilidade', '^\\+.*ills$'),
      o('spell', 'All spell skills', 'Todos os feitiços', '^\\+.*all sp.*ls$'),
      o('fire', 'Fire spell skills', 'Feitiços de fogo', '^\\+.*re sp.*ls$'),
      o('cold', 'Cold spell skills', 'Feitiços de gelo', '^\\+.*ld sp.*ls$'),
      o('light', 'Lightning spell skills', 'Feitiços de raio', '^\\+.*ng sp.*ls$'),
      o('chaos', 'Chaos spell skills', 'Feitiços de caos', '^\\+.*os sp.*ls$'),
      o('phys', 'Physical spell skills', 'Feitiços físicos', '^\\+.*al sp.*ls$'),
      o('melee', 'Melee skills', 'Habilidades corpo a corpo', '^\\+.*ee sk.*ls$'),
      o('proj', 'Projectile skills', 'Habilidades de projétil', '^\\+.*ile sk.*ls$'),
      o('minion', 'Minion skills', 'Habilidades de lacaios', '^\\+.*ion sk.*ls$'),
    ],
  },
  {
    id: 'attr',
    en: 'Attributes',
    pt: 'Atributos',
    options: [
      o('str', 'Strength', 'Força', 'o (all a|str)'),
      o('dex', 'Dexterity', 'Destreza', 'o (all a|dex)'),
      o('int', 'Intelligence', 'Inteligência', 'o (all a|int)'),
    ],
  },
];

/** Regex para inteiros >= n (até 99), ex.: 15 → "(1[5-9]|[2-9]\d)". */
export function atLeast(n: number): string {
  n = Math.max(0, Math.min(99, Math.floor(n)));
  if (n <= 0) return '\\d+';
  const t = Math.floor(n / 10);
  const u = n % 10;
  const parts: string[] = [];
  if (t === 0) parts.push(u === 9 ? '9' : `[${u}-9]`, '[1-9]\\d');
  else {
    parts.push(u === 0 ? `${t}\\d` : u === 9 ? `${t}9` : `${t}[${u}-9]`);
    if (t < 9) parts.push(t + 1 === 9 ? '9\\d' : `[${t + 1}-9]\\d`);
  }
  return parts.length === 1 ? parts[0] : `(${parts.join('|')})`;
}

/** Regex para inteiros <= n (1..99), ex.: 33 → "([1-9]|[12]\d|3[0-3])". */
export function atMost(n: number): string {
  n = Math.max(1, Math.min(99, Math.floor(n)));
  const t = Math.floor(n / 10);
  const u = n % 10;
  const parts: string[] = [t === 0 ? `[1-${u}]` : '[1-9]'];
  if (t >= 2) parts.push(t === 2 ? '1\\d' : `[1-${t - 1}]\\d`);
  if (t >= 1) parts.push(u === 0 ? `${t}0` : `${t}[0-${u}]`);
  return parts.length === 1 ? parts[0] : `(${parts.join('|')})`;
}

export interface VendorSelection {
  classes: Set<string>;
  options: Set<string>; // "grupo:opção"
  /** Grupos de modificadores: 'any' = basta um (OU), 'all' = todos (E). */
  modMode: 'any' | 'all';
  moveSpeed: number; // 0 = desligado
  minItemLevel: number; // 0 = desligado
  maxReqLevel: number; // 0 = desligado
}

const MOD_GROUPS = new Set(['res', 'defmods', 'damage', 'speed', 'skills', 'attr', 'other']);

/** Monta a busca final. Retorna os termos (cada um entre aspas) e o texto completo. */
export function buildVendorRegex(sel: VendorSelection): { terms: string[]; text: string; over: boolean } {
  const terms: string[] = [];
  const cls = VENDOR_CLASSES.flatMap((g) => g.options).filter((c) => sel.classes.has(c.id));
  if (cls.length) terms.push(cls.map((c) => c.pattern).join('|'));

  const modPieces: string[] = [];
  for (const g of VENDOR_GROUPS) {
    const picked = g.options.filter((x) => sel.options.has(`${g.id}:${x.id}`)).map((x) => x.pattern);
    if (!picked.length) continue;
    if (MOD_GROUPS.has(g.id)) {
      if (sel.modMode === 'all') terms.push(...picked);
      else modPieces.push(...picked);
    } else terms.push(picked.join('|'));
  }
  if (sel.moveSpeed > 0) {
    const ms = `${atLeast(sel.moveSpeed)}% i.*mov`;
    if (sel.modMode === 'all') terms.push(ms);
    else modPieces.push(ms);
  }
  if (modPieces.length) terms.push(modPieces.join('|'));
  if (sel.minItemLevel > 0) terms.push(`m level: ${atLeast(sel.minItemLevel)}`);
  if (sel.maxReqLevel > 0) terms.push(`s: level ${atMost(sel.maxReqLevel)}\\b`);

  const text = terms.map((t) => `"${t}"`).join(' ');
  return { terms, text, over: text.length > SEARCH_LIMIT };
}
