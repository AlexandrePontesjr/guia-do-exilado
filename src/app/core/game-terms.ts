/**
 * Termos do jogo que não são nomes de itens: raridades, estados do item e categorias de economia.
 * en = como aparecem no jogo e no PoE2DB; pt = como aparecem no cliente em português (PoE2DB /pt/).
 * Quem decide qual usar é Configurações -> Idioma do jogo (DataService.term).
 *
 * Frases da interface usam marcadores `{g:chave:formas}` (ver `resolveGameMarkers`):
 *   formas: pl (plural), f (feminino), l (minúsculas, só em português), u (inicial maiúscula), e artigo/preposição com o gênero certo
 *   (o, um, do, no, ao, pelo), por exemplo `{g:waystone:pl:o}` = "os waystones" ou "as Pedras-guia".
 * Nomes de itens usam `{n:Nome em inglês}` (nome oficial no idioma do jogo, via DataService.gameName).
 */
export interface GameTerm {
  en: string;
  pt: string;
  /** Plurais (se faltar, en/pt + "s"). */
  enPl?: string;
  ptPl?: string;
  /** Adjetivos: feminino e feminino plural em português. */
  ptF?: string;
  ptFPl?: string;
  /** Gênero da palavra em português ('m' padrão). */
  g?: 'm' | 'f';
  /** Gênero usado numa frase em português quando a palavra aparece em inglês (se faltar, vale g). Waystone: feminino, como a pedra-guia. */
  ge?: 'm' | 'f';
}

export const GAME_TERMS: Record<string, GameTerm> = {
  // Raridades e estados do item (adjetivos: concordam com o substantivo em português).
  'rarity.normal': { en: 'Normal', pt: 'Normal', ptF: 'Normal', ptPl: 'Normais', ptFPl: 'Normais', enPl: 'Normal' },
  'rarity.magic': { en: 'Magic', pt: 'Mágico', ptF: 'Mágica', ptPl: 'Mágicos', ptFPl: 'Mágicas', enPl: 'Magic' },
  'rarity.rare': { en: 'Rare', pt: 'Raro', ptF: 'Rara', ptPl: 'Raros', ptFPl: 'Raras', enPl: 'Rares' },
  'rarity.unique': { en: 'Unique', pt: 'Único', ptF: 'Única', ptPl: 'Únicos', ptFPl: 'Únicas', enPl: 'Uniques' },
  'stat.rarity': { en: 'Rarity', pt: 'Raridade', g: 'f' },
  'stat.rares': { en: 'Rares', pt: 'Raros' },
  'stat.waystones': { en: 'Waystones', pt: 'Pedras-guia', g: 'f' },
  corrupted: { en: 'Corrupted', pt: 'Corrompido', ptF: 'Corrompida', ptPl: 'Corrompidos', ptFPl: 'Corrompidas', enPl: 'Corrupted' },
  unidentified: { en: 'Unidentified', pt: 'Não identificado', ptF: 'Não identificada', ptPl: 'Não identificados', ptFPl: 'Não identificadas', enPl: 'Unidentified' },
  mirrored: { en: 'Mirrored', pt: 'Espelhado', ptF: 'Espelhada', ptPl: 'Espelhados', ptFPl: 'Espelhadas', enPl: 'Mirrored' },
  sanctified: { en: 'Sanctified', pt: 'Santificado', ptF: 'Santificada', ptPl: 'Santificados', ptFPl: 'Santificadas', enPl: 'Sanctified' },
  desecrated: { en: 'Desecrated', pt: 'Profanado', ptF: 'Profanada', ptPl: 'Profanados', ptFPl: 'Profanadas', enPl: 'Desecrated' },
  twiceCorrupted: { en: 'Twice Corrupted', pt: 'Corrompido Duas Vezes' },
  fractured: { en: 'Fractured', pt: 'Fraturado', ptF: 'Fraturada', ptPl: 'Fraturados', ptFPl: 'Fraturadas', enPl: 'Fractured' },
  'kind.Currency': { en: 'Currency', pt: 'Moedas', g: 'f' },
  'kind.Fragments': { en: 'Fragments', pt: 'Fragmentos' },
  'kind.Runes': { en: 'Runes', pt: 'Runas', g: 'f' },
  'kind.SoulCores': { en: 'Soul Cores', pt: "Núcleos d'Alma" },
  'kind.Essences': { en: 'Essences', pt: 'Essências', g: 'f' },
  'kind.Idols': { en: 'Idols', pt: 'Ídolos' },
  'kind.UncutGems': { en: 'Uncut Gems', pt: 'Gemas Brutas', g: 'f' },
  'kind.LineageSupportGems': { en: 'Lineage Support Gems', pt: 'Gemas de Reforço de Linhagem', g: 'f' },
  'kind.Abyss': { en: 'Abyssal Bones', pt: 'Ossos Abissais' },
  'kind.Ritual': { en: 'Ritual', pt: 'Ritual' },
  'kind.Expedition': { en: 'Expedition', pt: 'Expedição', g: 'f' },
  'kind.Delirium': { en: 'Delirium', pt: 'Delírio' },
  'kind.Breach': { en: 'Breach', pt: 'Fenda', g: 'f' },
  // Palavras do jogo usadas dentro de frases e rótulos da interface.
  waystone: { en: 'Waystone', pt: 'Pedra-guia', enPl: 'Waystones', ptPl: 'Pedras-guia', g: 'f' },
  currency: { en: 'Currency', pt: 'Moeda', enPl: 'Currencies', ptPl: 'Moedas', g: 'f', ge: 'f' },
  gem: { en: 'Gem', pt: 'Gema', g: 'f' },
  rune: { en: 'Rune', pt: 'Runa', g: 'f' },
  socket: { en: 'Socket', pt: 'Soquete' },
  essence: { en: 'Essence', pt: 'Essência', g: 'f' },
  omen: { en: 'Omen', pt: 'Presságio' },
  alloy: { en: 'Alloy', pt: 'Alloy', enPl: 'Alloys', ptPl: 'Alloys' },
  flux: { en: 'Flux', pt: 'Flux', enPl: 'Fluxes', ptPl: 'Fluxes' },
  desecrate: { en: 'Desecrate', pt: 'Profanar' },
  spirit: { en: 'Spirit', pt: 'Espírito' },
  charm: { en: 'Charm', pt: 'Patuá', enPl: 'Charms', ptPl: 'Patuás' },
  flask: { en: 'Flask', pt: 'Frasco', enPl: 'Flasks', ptPl: 'Frascos' },
  tattoo: { en: 'Tattoo', pt: 'Tatuagem', enPl: 'Tattoos', ptPl: 'Tatuagens', g: 'f' },
  resistance: { en: 'Resistance', pt: 'Resistência', g: 'f' },
  'elem.fire': { en: 'Fire', pt: 'Fogo' },
  'elem.cold': { en: 'Cold', pt: 'Gelo' },
  'elem.lightning': { en: 'Lightning', pt: 'Raio' },
  'elem.chaos': { en: 'Chaos', pt: 'Caos' },
  // Craft: abas e selos.
  'craft.currencies': { en: 'Currencies', pt: 'Moedas' },
  'craft.essences': { en: 'Essences', pt: 'Essências' },
  'craft.desecrate': { en: 'Desecrate', pt: 'Profanar' },
  'craft.alloys': { en: 'Alloys', pt: 'Alloys' },
  'craft.fluxes': { en: 'Fluxes', pt: 'Fluxes' },
  'craft.augments': { en: 'Augments', pt: 'Sockets' },
  'craft.omens': { en: 'Omens', pt: 'Presságios' },
  'craft.sockets': { en: 'Sockets', pt: 'Soquetes' },
  'craft.essence': { en: 'Essence', pt: 'Essência' },
  'craft.desecrated': { en: 'Desecrated', pt: 'Profanado' },
  'craft.desecratedPl': { en: 'Desecrated', pt: 'Profanados' },
  'craft.otherworldly': { en: 'Otherworldly', pt: 'Otherworldly' },
};

const ARTICLES: Record<string, [string, string, string, string]> = {
  // [masc. singular, fem. singular, masc. plural, fem. plural]
  o: ['o', 'a', 'os', 'as'],
  um: ['um', 'uma', 'uns', 'umas'],
  do: ['do', 'da', 'dos', 'das'],
  no: ['no', 'na', 'nos', 'nas'],
  ao: ['ao', 'à', 'aos', 'às'],
  pelo: ['pelo', 'pela', 'pelos', 'pelas'],
};

const plural = (w: string) => (w.endsWith('s') ? w : w + 's');

/** Resolve uma palavra do jogo: idioma do jogo ('en' | 'pt'), idioma da interface e formas (pl, f, l, o, um, do, no, ao, pelo). */
export function gameTermText(key: string, mode: 'en' | 'pt', uiLang: 'pt-BR' | 'en', forms: string[] = []): string {
  const t = GAME_TERMS[key];
  if (!t) return key;
  const pl = forms.includes('pl');
  const fem = forms.includes('f');
  let word: string;
  if (mode === 'pt') word = pl ? ((fem ? t.ptFPl : undefined) ?? t.ptPl ?? plural(t.pt)) : fem ? (t.ptF ?? t.pt) : t.pt;
  else word = pl ? (t.enPl ?? plural(t.en)) : t.en;
  // 'l': minúsculas no meio da frase (em português do jogo; em inglês só quando a interface também está em inglês).
  if (forms.includes('l') && (mode === 'pt' || uiLang === 'en')) word = word.toLowerCase();
  const up = forms.includes('u');
  const cap = (w: string) => (up ? w.charAt(0).toUpperCase() + w.slice(1) : w);
  const art = uiLang === 'pt-BR' ? forms.find((f) => Object.hasOwn(ARTICLES, f)) : undefined;
  if (!art) return cap(word);
  const gender = mode === 'pt' ? (fem ? 'f' : (t.g ?? 'm')) : (t.ge ?? t.g ?? 'm');
  return `${cap(ARTICLES[art][(pl ? 2 : 0) + (gender === 'f' ? 1 : 0)])} ${word}`;
}

/** Troca `{g:chave:formas}` pelo termo no idioma do jogo e `{n:Nome em inglês}` pelo nome oficial do item. */
export function resolveGameMarkers(text: string, mode: 'en' | 'pt', uiLang: 'pt-BR' | 'en', itemName: (en: string) => string): string {
  if (!text.includes('{g:') && !text.includes('{n:')) return text;
  return text
    .replace(/\{g:([A-Za-z0-9_.]+)((?::[a-z]+)*)\}/g, (_m, key: string, f: string) => gameTermText(key, mode, uiLang, f ? f.slice(1).split(':') : []))
    .replace(/\{n:([^}]+)\}/g, (_m, name: string) => itemName(name));
}
