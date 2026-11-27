/**
 * Biblioteca de buscas prontas para o vendedor (campanha). Simples de propósito: um ponto de
 * partida para quem está começando. Os trechos são os mesmos do gerador (vendor-regex.ts).
 *
 * Sintaxe do PoE2: termos entre aspas separados por espaço = E; "a|b" = OU;
 * ^ e $ = começo e fim da linha do modificador.
 */

export interface LibraryEntry {
  id: string;
  section: 'essentials' | 'class';
  icon: string; // nome do IconComponent
  pt: { name: string; desc: string };
  en: { name: string; desc: string };
  text: string;
}

/** Arma de ataque: dano físico/elemental adicional, dano físico aumentado, vel. de ataque, +nível de habilidades. */
const ATTACK = '"adds.*phy|adds.*(fi|co|li)|d phy|ck sp|^\\+.*ills$"';
/** Arma de feitiço: dano de feitiço, vel. de conjuração, +nível de habilidades. */
const SPELL = '"ell da|st sp|^\\+.*ills$"';

const weapon = (id: string, cls: string, pt: string, en: string, mods = ATTACK, ptDesc?: string, enDesc?: string): LibraryEntry => ({
  id,
  section: 'class',
  icon: 'sword',
  pt: { name: pt, desc: ptDesc ?? 'Dano físico e elemental adicional, dano físico, vel. de ataque e +nível de habilidades.' },
  en: { name: en, desc: enDesc ?? 'Added physical and elemental damage, physical damage, attack speed and +level of skills.' },
  text: `"${cls}" ${mods}`,
});

const SPELL_PT = 'Dano de feitiço, vel. de conjuração e +nível de habilidades.';
const SPELL_EN = 'Spell damage, cast speed and +level of skills.';

export const REGEX_LIBRARY: LibraryEntry[] = [
  {
    id: 'lib-ms',
    section: 'essentials',
    icon: 'route',
    pt: { name: 'Botas com velocidade de movimento', desc: 'Botas com movement speed.' },
    en: { name: 'Boots with movement speed', desc: 'Boots with movement speed.' },
    text: '"s: boo" "movement speed"',
  },
  {
    id: 'lib-res',
    section: 'essentials',
    icon: 'shield',
    pt: { name: 'Resistências elementais', desc: 'Resistência a fogo, gelo, raio ou a todas.' },
    en: { name: 'Elemental resistances', desc: 'Fire, cold, lightning or all resistances.' },
    text: '"(fire|cold|lightning) res|all elemental res"',
  },
  {
    id: 'lib-life',
    section: 'essentials',
    icon: 'heart',
    pt: { name: 'Vida máxima', desc: 'Equipamentos com vida máxima.' },
    en: { name: 'Maximum life', desc: 'Gear with maximum life.' },
    text: '"to maximum life"',
  },
  {
    id: 'lib-mana',
    section: 'essentials',
    icon: 'drop',
    pt: { name: 'Mana máxima', desc: 'Equipamentos com mana máxima.' },
    en: { name: 'Maximum mana', desc: 'Gear with maximum mana.' },
    text: '"to maximum mana"',
  },
  {
    id: 'lib-spirit',
    section: 'essentials',
    icon: 'spark',
    pt: { name: 'Espírito (Spirit)', desc: 'Equipamentos com +Spirit.' },
    en: { name: 'Spirit', desc: 'Gear with +Spirit.' },
    text: '"to spirit"',
  },
  {
    id: 'lib-gems',
    section: 'essentials',
    icon: 'gem',
    pt: { name: '+ nível de habilidades', desc: 'Qualquer "+# to Level of all ... Skills".' },
    en: { name: '+ level of skills', desc: 'Any "+# to Level of all ... Skills".' },
    text: '"^\\+.*ills$"',
  },
  weapon('lib-bow', 's: bow', 'Arco (Bow)', 'Bow'),
  weapon('lib-crossbow', 's: cr', 'Besta (Crossbow)', 'Crossbow'),
  weapon('lib-mace', 's: (one|two) hand m', 'Maça (Mace)', 'Mace'),
  weapon('lib-qstaff', 's: qua', 'Bastão (Quarterstaff)', 'Quarterstaff'),
  weapon('lib-spear', 's: spe', 'Lança (Spear)', 'Spear'),
  weapon('lib-wand', 's: wa', 'Varinha (Wand)', 'Wand', SPELL, SPELL_PT, SPELL_EN),
  weapon('lib-staff', 's: st', 'Cajado (Staff)', 'Staff', SPELL, SPELL_PT, SPELL_EN),
  weapon(
    'lib-sceptre',
    's: sc',
    'Cetro (Sceptre)',
    'Sceptre',
    '"o spi|minion|^\\+.*ills$"',
    'Spirit, bônus de lacaios e +nível de habilidades.',
    'Spirit, minion bonuses and +level of skills.',
  ),
  weapon(
    'lib-focus',
    's: fo',
    'Foco (Focus)',
    'Focus',
    '"m ene|ell da|st sp|^\\+.*ills$"',
    'Escudo de energia, dano de feitiço, vel. de conjuração e +nível de habilidades.',
    'Energy shield, spell damage, cast speed and +level of skills.',
  ),
];
