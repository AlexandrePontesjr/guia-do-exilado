/**
 * Rótulos curtos (pt-BR) e notas padrão dos modificadores de mapa, por ID.
 * Notas: 0 neutro · 1 tranquilo · 2 atenção · 3 perigoso · 4 evitar.
 * As notas padrão são só um ponto de partida: cada jogador ajusta na página Mapas
 * (ou clicando no modificador no painel do mapa).
 */
export const MAP_MOD_LABELS: Record<string, string> = {
  '000': 'mods desconhecidos',
  '001': 'quantidade de itens (mod antigo)',
  '002': 'raridade de itens (mod antigo)',
  '003': 'ouro',
  '004': 'experiência',
  '005': 'tamanho dos packs (mod antigo)',
  '006': 'packs extras',
  '007': 'baús extras',
  '008': 'monstros mágicos',
  '010': 'baús mágicos',
  '011': 'baús raros',
  '012': 'tamanho de packs mágicos',
  '013': 'mods extras em raros',
  '014': 'santuário extra',
  '015': 'baú-forte extra',
  '016': 'essência extra',
  '017': 'packs de mortos-vivos',
  '018': 'packs de bestas',
  '019': 'packs ezomitas',
  '020': 'packs faridun',
  '021': 'packs vaal',
  '022': 'packs da Guarda de Ferro',
  '023': 'packs pestilentos',
  '024': 'packs transcendidos',
  '025': 'packs de espinhos',
  '026': 'dano extra de fogo',
  '027': 'dano extra de gelo',
  '028': 'dano extra de raio',
  '029': 'dano dos monstros',
  '030': 'velocidade dos monstros',
  '031': 'crítico dos monstros',
  '032': 'mais vida dos monstros',
  '033': 'resist. elementais dos monstros',
  '034': 'monstros com armadura',
  '035': 'monstros evasivos',
  '036': 'vida como escudo de energia',
  '037': 'chance de veneno',
  '038': 'chance de sangramento',
  '039': 'limiar de stun/ailment',
  '040': 'quebra de armadura',
  '041': 'precisão dos monstros',
  '042': 'dano extra de caos',
  '043': 'acúmulo de stun',
  '044': 'aplicação de ailments',
  '045': 'projéteis extras',
  '046': 'área de efeito dos monstros',
  '047': 'maldição: Enfeeble',
  '048': 'maldição: Temporal Chains',
  '049': 'maldição: Elemental Weakness',
  '050': 'chão em chamas',
  '051': 'chão congelante',
  '052': 'chão eletrificado',
  '053': 'penetração elemental',
  '054': 'resist. máxima do jogador',
  '055': 'menos cargas de frasco',
  '056': 'menos recuperação de vida/ES',
  '057': 'menos recarga de habilidades',
  '058': 'resist. a crítico dos monstros',
  '059': 'menos efeito de maldições',
  '060': 'roubo de cargas',
  '201': 'delírio',
  '202': 'waystones (mod antigo)',
  'p-rarity': 'raridade de itens',
  'p-quantity': 'quantidade de itens',
  'p-pack': 'tamanho dos packs',
  'p-monsterRarity': 'monstros raros',
  'p-waystones': 'chance de waystones',
  '203': 'tablets',
  '204': 'fragmentos de simulacro',
  '205': 'chance de mod extra em raros',
  '206': 'mods extras em únicos',
};

export const MAP_MOD_DEFAULT_RANKS: Record<string, number> = {
  '000': 3,
  '029': 1,
  '026': 1,
  '027': 1,
  '028': 1,
  '042': 1,
  '030': 2,
  '031': 2,
  '045': 2,
  '047': 1,
  '048': 2,
  '049': 2,
  '050': 1,
  '051': 1,
  '052': 1,
  '053': 2,
  '054': 3,
  '055': 1,
  '056': 3,
  '057': 1,
  '059': 1,
};

export const MAP_MOD_TYPES = ['props', 'player', 'monsters', 'bosses', 'area'] as const;

/**
 * Mods que rolam nos waystones da versão atual (poe2db, Waystones). Os demais vêm de versões
 * antigas (via Exile-UI) e ficam escondidos por padrão na página Mapas.
 * Cada mod atual traz linhas extras ("#% more Waystones found", "#% more Rarity...") que somam
 * nas propriedades do waystone (Item Rarity, Monster Pack Size...).
 */
export const CURRENT_WAYSTONE_MODS = new Set([
  '013', '026', '027', '028', '029', '030', '031', '032', '033', '034', '035', '036', '037', '038', '039',
  '040', '041', '042', '043', '044', '045', '046', '047', '048', '049', '050', '051', '052', '053', '054',
  '055', '056', '057', '058', '059',
]);

/** Propriedades do waystone tratadas como itens de interesse (estrela + valor mínimo). */
export const MAP_PROP_MODS: { id: string; key: string }[] = [
  { id: 'p-rarity', key: 'rarity' },
  { id: 'p-quantity', key: 'quantity' },
  { id: 'p-pack', key: 'pack' },
  { id: 'p-monsterRarity', key: 'monsterRarity' },
  { id: 'p-waystones', key: 'waystones' },
];
export type MapModType = (typeof MAP_MOD_TYPES)[number];
