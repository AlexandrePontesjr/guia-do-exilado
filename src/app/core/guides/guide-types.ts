/** Modelo dos guias: um guia tem capítulos, e cada capítulo é uma lista de blocos. */

export type ItemRarity = 'normal' | 'magic' | 'rare';

/** Cartão de item ilustrativo (nunca é arte do jogo: só texto e cores de raridade). */
export interface ItemCard {
  name: string;
  rarity: ItemRarity;
  mods: string[];
  /** Texto quando não há modificadores. */
  empty?: string;
}

export interface CurrencyRow {
  /** Nome em inglês da currency (usado para achar o ícone no poe.ninja). Vazio = sem ícone. */
  cur: string;
  name: string;
  desc: string;
}

export type GuideBlock =
  | { t: 'p'; text: string }
  | { t: 'rarity'; items: { cls: 'normal' | 'magic' | 'rare' | 'unique'; name: string; desc: string }[] }
  | { t: 'cur'; items: CurrencyRow[] }
  | { t: 'flow'; before: ItemCard; cur: string; curName: string; after: ItemCard; note: string }
  | { t: 'callout'; kind: 'good' | 'bad' | 'info' | 'warn'; text: string }
  | { t: 'table'; head: string[]; rows: string[][] }
  | { t: 'image'; src: string; alt: string; caption?: string }
  | { t: 'code'; label: string; pattern: string; /** Busca para o cliente em português; '' = ainda não existe. */ patternPt?: string; note?: string }
  | { t: 'tree' }
  | { t: 'workshop' }
  | { t: 'links'; items: { label: string; url: string }[] };

export interface GuideChapter {
  id: string;
  title: string;
  intro?: string;
  blocks: GuideBlock[];
}

export type GuideCategory = 'campanha' | 'endgame' | 'farm' | 'crafting' | 'economia';
export type GuideLevel = 'iniciante' | 'intermediario' | 'avancado';

export const GUIDE_CATEGORIES: GuideCategory[] = ['campanha', 'endgame', 'farm', 'crafting', 'economia'];
export const GUIDE_LEVELS: GuideLevel[] = ['iniciante', 'intermediario', 'avancado'];

export interface Guide {
  id: string;
  title: string;
  category: GuideCategory;
  level: GuideLevel;
  desc: string;
  readMin: number;
  /** Imagem de capa da biblioteca (caminho em public/). */
  cover?: string;
  chapters: GuideChapter[];
}
