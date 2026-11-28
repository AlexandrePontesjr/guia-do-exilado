/**
 * Termos do jogo que não são nomes de itens: raridades, estados do item e categorias de economia.
 * en = como aparecem no jogo e no PoE2DB; pt = como aparecem no cliente em português (PoE2DB /pt/).
 * Quem decide qual usar é Configurações -> Idioma do jogo (DataService.term).
 */
export const GAME_TERMS: Record<string, { en: string; pt: string }> = {
  'rarity.normal': { en: 'Normal', pt: 'Normal' },
  'rarity.magic': { en: 'Magic', pt: 'Mágico' },
  'rarity.rare': { en: 'Rare', pt: 'Raro' },
  'rarity.unique': { en: 'Unique', pt: 'Único' },
  'stat.rarity': { en: 'Rarity', pt: 'Raridade' },
  'stat.rares': { en: 'Rares', pt: 'Raros' },
  'stat.waystones': { en: 'Waystones', pt: 'Waystones' },
  corrupted: { en: 'Corrupted', pt: 'Corrompido' },
  unidentified: { en: 'Unidentified', pt: 'Não identificado' },
  mirrored: { en: 'Mirrored', pt: 'Espelhado' },
  'kind.Currency': { en: 'Currency', pt: 'Moedas' },
  'kind.Fragments': { en: 'Fragments', pt: 'Fragmentos' },
  'kind.Runes': { en: 'Runes', pt: 'Runas' },
  'kind.SoulCores': { en: 'Soul Cores', pt: "Núcleos d'Alma" },
  'kind.Essences': { en: 'Essences', pt: 'Essências' },
  'kind.Idols': { en: 'Idols', pt: 'Ídolos' },
  'kind.UncutGems': { en: 'Uncut Gems', pt: 'Gemas Brutas' },
  'kind.LineageSupportGems': { en: 'Lineage Support Gems', pt: 'Gemas de Reforço de Linhagem' },
  'kind.Abyss': { en: 'Abyssal Bones', pt: 'Ossos Abissais' },
  'kind.Ritual': { en: 'Ritual', pt: 'Ritual' },
  'kind.Expedition': { en: 'Expedition', pt: 'Expedição' },
  'kind.Delirium': { en: 'Delirium', pt: 'Delírio' },
  'kind.Breach': { en: 'Breach', pt: 'Fenda' },
};
