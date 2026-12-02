// Teste unitário dos perfis de melhoria: node scripts/test-upgrade-profiles.mjs
import assert from 'node:assert/strict';
import { parseItem } from '../src/app/core/item-parser.ts';
import { UPGRADE_PROFILES, buildUpgradeRequest, detectUpgradeProfile } from '../src/app/core/price/upgrade-profiles.ts';

const MOCK_STATS = [
  ['explicit', '#% increased physical damage', 'explicit.stat_phys_pct'],
  ['explicit', 'adds # to # physical damage', 'explicit.stat_flat_phys'],
  ['explicit', 'adds # to # physical damage to attacks', 'explicit.stat_flat_phys_atk'],
  ['explicit', 'adds # to # lightning damage', 'explicit.stat_flat_light'],
  ['explicit', 'adds # to # lightning damage to attacks', 'explicit.stat_flat_light_atk'],
  ['explicit', 'adds # to # fire damage', 'explicit.stat_flat_fire'],
  ['explicit', '#% increased elemental damage with attacks', 'explicit.stat_edwa'],
  ['explicit', '#% increased attack speed', 'explicit.stat_as'],
  ['explicit', '# to level of all projectile skills', 'explicit.stat_proj_lvl'],
  ['explicit', '# to level of all melee skills', 'explicit.stat_melee_lvl'],
  ['explicit', '# to level of all attack skills', 'explicit.stat_atk_lvl'],
  ['explicit', '#% to critical hit chance', 'explicit.stat_crit'],
  ['explicit', '#% increased critical hit chance', 'explicit.stat_crit_glob'],
  ['explicit', '#% increased spell damage', 'explicit.stat_spell_dmg'],
  ['explicit', '# to level of all spell skills', 'explicit.stat_spell_lvl'],
  ['explicit', '# to level of all fire spell skills', 'explicit.stat_fire_spell_lvl'],
  ['explicit', '# to level of all lightning spell skills', 'explicit.stat_light_spell_lvl'],
  ['explicit', '#% increased fire damage', 'explicit.stat_fire_dmg'],
  ['explicit', '#% increased lightning damage', 'explicit.stat_light_dmg'],
  ['explicit', 'gain #% of damage as extra lightning damage', 'explicit.stat_extra_light'],
  ['explicit', '#% increased cast speed', 'explicit.stat_cast_spd'],
  ['explicit', '#% increased critical hit chance for spells', 'explicit.stat_spell_crit'],
  ['explicit', '# to level of all minion skills', 'explicit.stat_minion_lvl'],
  ['explicit', '# to spirit', 'explicit.stat_spirit'],
  ['explicit', 'minions deal #% increased damage', 'explicit.stat_minion_dmg'],
  ['explicit', 'minions have #% increased attack and cast speed', 'explicit.stat_minion_spd'],
  ['explicit', '# to maximum life', 'explicit.stat_life'],
  ['explicit', '# to maximum energy shield', 'explicit.stat_es_flat'],
  ['explicit', '#% increased energy shield', 'explicit.stat_es_pct'],
  ['explicit', '# to armour', 'explicit.stat_ar_flat'],
  ['explicit', '#% increased armour', 'explicit.stat_ar_pct'],
  ['explicit', '# to evasion rating', 'explicit.stat_ev_flat'],
  ['explicit', '#% increased evasion rating', 'explicit.stat_ev_pct'],
  ['explicit', '#% increased block chance', 'explicit.stat_block'],
  ['explicit', '#% increased movement speed', 'explicit.stat_ms'],
  ['pseudo', '# total maximum life', 'pseudo.pseudo_total_life'],
  ['pseudo', '#% total elemental resistance', 'pseudo.pseudo_total_elemental_resistance'],
  ['pseudo', '#% total to chaos resistance', 'pseudo.pseudo_total_chaos_resistance'],
  ['pseudo', '#% increased movement speed', 'pseudo.pseudo_increased_movement_speed'],
];

const mockData = {
  statId(key, types) {
    for (const t of types) {
      const hit = MOCK_STATS.find(([type, k]) => type === t && k === key);
      if (hit) return { id: hit[2], text: hit[1], type: hit[0] };
    }
    return null;
  },
};

assert.equal(UPGRADE_PROFILES.length, 9, 'todos os 9 perfis curados existem');
assert.ok(UPGRADE_PROFILES.every((p) => p.image.startsWith('icons/upgrade/')), 'todos os perfis têm imagem local');

// 1) Arco físico + lightning (sem melee skills nem adds to attacks)
const bowText = `Item Class: Bows
Rarity: Rare
Storm Song
Expert Dualstring Bow
--------
Physical Damage: 80-160 (augmented)
Lightning Damage: 10-110 (augmented)
Critical Hit Chance: 6.50%
Attacks per Second: 1.40 (augmented)
--------
Item Level: 82
--------
140% increased Physical Damage
Adds 10 to 110 Lightning Damage
14% increased Attack Speed
+2 to Level of all Projectile Skills`;

const bow = parseItem(bowText);
assert.ok(bow, 'arco parseado');
assert.equal(detectUpgradeProfile(bow).profileId, 'phys', 'arco com pdps > edps detecta phys');

const bowPhysReq = buildUpgradeRequest(
  {
    item: bow,
    profileId: 'auto',
    includeCurrentMods: false,
    useCurrentAsMin: true,
    ignoreCorrupted: true,
    league: 'Standard',
  },
  mockData,
);
assert.equal(bowPhysReq.category, 'weapon.bow');
assert.equal(bowPhysReq.corrupted, 'no');
assert.ok(bowPhysReq.pdps && bowPhysReq.pdps.min === 168);
const bowWeight = bowPhysReq.statGroups?.find((g) => g.mode === 'weight');
assert.ok(bowWeight && bowWeight.filters.length <= 6, `arco phys enxuto (${bowWeight?.filters.length})`);
assert.ok(bowWeight.filters.some((f) => f.id === 'explicit.stat_phys_pct'));
assert.ok(!bowWeight.filters.some((f) => f.id === 'explicit.stat_melee_lvl'), 'arco não inclui melee skills');
assert.ok(!bowWeight.filters.some((f) => f.id === 'explicit.stat_flat_phys_atk'), 'arco não inclui to attacks');

const bowElemReq = buildUpgradeRequest(
  {
    item: bow,
    profileId: 'elem',
    element: 'lightning',
    includeCurrentMods: false,
    useCurrentAsMin: true,
    ignoreCorrupted: false,
    league: 'Standard',
  },
  mockData,
);
assert.equal(bowElemReq.corrupted, undefined);
assert.ok(bowElemReq.edps && bowElemReq.edps.min === 84);
const bowElemWeight = bowElemReq.statGroups?.find((g) => g.mode === 'weight');
assert.ok(bowElemWeight?.filters.some((f) => f.id === 'explicit.stat_flat_light'));
assert.ok(!bowElemWeight?.filters.some((f) => f.id === 'explicit.stat_flat_fire'), 'elem lightning não inclui fire');

// 2) Varinha caster (caso da imagem: Attuned Wand com Gain Extra Lightning, Spell Damage, +2 Spell Skills, Cast Speed)
const wandText = `Item Class: Wands
Rarity: Rare
New Item
Attuned Wand
--------
Item Level: 99
--------
Gain 6% of Damage as Extra Lightning Damage (implicit)
64% increased Spell Damage
+2 to Level of all Spell Skills
14% increased Cast Speed`;

const wand = parseItem(wandText);
assert.ok(wand, 'varinha parseada');
const wandAuto = detectUpgradeProfile(wand);
assert.equal(wandAuto.profileId, 'caster');
assert.equal(wandAuto.element, 'lightning');

const wandReq = buildUpgradeRequest(
  {
    item: wand,
    profileId: 'auto',
    includeCurrentMods: false,
    useCurrentAsMin: false,
    ignoreCorrupted: true,
    league: 'Standard',
  },
  mockData,
);
assert.equal(wandReq.category, 'weapon.wand');
const wandWeight = wandReq.statGroups?.find((g) => g.mode === 'weight');
assert.ok(wandWeight && wandWeight.filters.length <= 7, `varinha enxuta (${wandWeight?.filters.length})`);
for (const id of ['explicit.stat_spell_lvl', 'explicit.stat_spell_dmg', 'explicit.stat_cast_spd', 'explicit.stat_extra_light']) {
  assert.ok(wandWeight.filters.some((f) => f.id === id), `varinha inclui ${id}`);
}
assert.ok(!wandWeight.filters.some((f) => f.id === 'explicit.stat_fire_spell_lvl'), 'não mistura outros elementos');

// Caster com element 'any' não despeja os 5 elementos
const wandAnyReq = buildUpgradeRequest(
  {
    category: 'weapon.wand',
    profileId: 'caster',
    element: 'any',
    includeCurrentMods: false,
    useCurrentAsMin: false,
    ignoreCorrupted: true,
    league: 'Standard',
  },
  mockData,
);
const wandAnyWeight = wandAnyReq.statGroups?.find((g) => g.mode === 'weight');
assert.ok(wandAnyWeight && wandAnyWeight.filters.length <= 4, `caster any enxuto (${wandAnyWeight?.filters.length})`);
assert.ok(!wandAnyWeight.filters.some((f) => f.id === 'explicit.stat_fire_spell_lvl'));

// 3) Cetro minion + spirit
const sceptreText = `Item Class: Sceptres
Rarity: Rare
Soul Guide
Rattling Sceptre
--------
Spirit: 132 (augmented)
--------
Item Level: 79
--------
+2 to Level of all Minion Skills
Minions deal 45% increased Damage
Minions have 18% increased Attack and Cast Speed`;

const sceptre = parseItem(sceptreText);
assert.ok(sceptre, 'cetro parseado');
assert.equal(detectUpgradeProfile(sceptre).profileId, 'minion');

const sceptreReq = buildUpgradeRequest(
  {
    item: sceptre,
    profileId: 'auto',
    includeCurrentMods: false,
    useCurrentAsMin: true,
    ignoreCorrupted: true,
    league: 'Standard',
  },
  mockData,
);
assert.equal(sceptreReq.category, 'weapon.sceptre');
assert.deepEqual(sceptreReq.spirit, { min: 132, max: null });
const sceptreWeight = sceptreReq.statGroups?.find((g) => g.mode === 'weight');
assert.ok(sceptreWeight?.filters.some((f) => f.id === 'explicit.stat_minion_lvl'));
assert.ok(sceptreWeight?.filters.some((f) => f.id === 'explicit.stat_spirit'));

// 4) Bota preservando resistências com includeCurrentMods + sem duplicar no weight + sem block/armour/es
const bootsText = `Item Class: Boots
Rarity: Rare
Gale Stride
Sandsworn Sandals
--------
Evasion Rating: 185 (augmented)
--------
Item Level: 81
--------
+78 to maximum Life
+36% to Fire Resistance
+34% to Cold Resistance
+21% to Chaos Resistance
25% increased Movement Speed`;

const boots = parseItem(bootsText);
assert.ok(boots, 'bota parseada');
const bootsAuto = detectUpgradeProfile(boots);
assert.equal(bootsAuto.profileId, 'defence');
assert.ok(bootsAuto.defenceTags?.includes('ev') && bootsAuto.defenceTags?.includes('speed'));

const bootsReq = buildUpgradeRequest(
  {
    item: boots,
    profileId: 'auto',
    includeCurrentMods: true,
    useCurrentAsMin: true,
    ignoreCorrupted: true,
    league: 'Standard',
  },
  mockData,
);
assert.equal(bootsReq.category, 'armour.boots');
assert.equal(bootsReq.corrupted, 'no');
assert.deepEqual(bootsReq.ev, { min: 185, max: null });

const keepGrp = bootsReq.statGroups?.find((g) => g.mode === 'and');
assert.ok(keepGrp, 'grupo and para preservar mods atuais');
const byId = new Map(keepGrp.filters.map((f) => [f.id, f]));
assert.equal(byId.get('pseudo.pseudo_total_elemental_resistance')?.min, 70);
assert.equal(byId.get('pseudo.pseudo_total_chaos_resistance')?.min, 21);
assert.equal(byId.get('pseudo.pseudo_total_life')?.min, 78);
assert.equal(byId.get('pseudo.pseudo_increased_movement_speed')?.min, 25);

const bootsWeight = bootsReq.statGroups?.find((g) => g.mode === 'weight');
assert.ok(bootsWeight);
assert.ok(bootsWeight.filters.some((f) => f.id === 'explicit.stat_ev_flat'), 'bota de evasão inclui evasão');
assert.ok(!bootsWeight.filters.some((f) => f.id === 'explicit.stat_ar_flat'), 'não inclui armour em bota de evasão');
assert.ok(!bootsWeight.filters.some((f) => f.id === 'explicit.stat_es_flat'), 'não inclui ES em bota de evasão');
assert.ok(!bootsWeight.filters.some((f) => f.id === 'explicit.stat_block'), 'nunca inclui block em botas');
assert.ok(!bootsWeight.filters.some((f) => f.id === 'pseudo.pseudo_total_life'), 'não duplica life que já está no keep');

// 5) Bota de mago manual (ES + Velocidade) sem item de referência
const mageBootsReq = buildUpgradeRequest(
  {
    category: 'armour.boots',
    profileId: 'defence',
    defenceTags: ['es', 'speed'],
    includeCurrentMods: false,
    useCurrentAsMin: false,
    ignoreCorrupted: true,
    league: 'Standard',
  },
  mockData,
);
const mageWeight = mageBootsReq.statGroups?.find((g) => g.mode === 'weight');
assert.ok(mageWeight && mageWeight.filters.length === 3, `bota mago ES+MS tem exatamente 3 filtros (${mageWeight?.filters.length})`);
assert.ok(mageWeight.filters.some((f) => f.id === 'explicit.stat_es_flat'));
assert.ok(mageWeight.filters.some((f) => f.id === 'explicit.stat_es_pct'));
assert.ok(mageWeight.filters.some((f) => f.id === 'pseudo.pseudo_increased_movement_speed'));

// 6) Quiver não cai em defence
const quiverText = `Item Class: Quivers
Rarity: Rare
Fletching
Broadhead Quiver
--------
Item Level: 75
--------
Adds 5 to 12 Physical Damage to Attacks`;
const quiver = parseItem(quiverText);
assert.ok(quiver);
assert.equal(detectUpgradeProfile(quiver).profileId, 'phys');

console.log('upgrade-profiles OK');
