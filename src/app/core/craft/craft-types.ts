/** Tipos do simulador de Craft. Os dados (public/data/craft/*.json) vêm do PoE2DB (scripts/import-poe2db-craft.mjs). */

export interface CraftBase {
  name: string;
  /** Nome em português. */
  pt: string;
  img: string;
  props: string[];
  ptProps: string[];
  req: string;
  lvl: number;
  implicit: string[];
  ptImplicit: string[];
}

/** Uma linha de modificador = um tier de uma família (grupo). */
export interface CraftRow {
  id: string;
  fam: string;
  /** 1 = prefixo, 2 = sufixo. */
  gen: 1 | 2;
  /** Nível mínimo de item para rolar. */
  lvl: number;
  /** Peso de geração (0 = só por essência/profanação). */
  w: number;
  tags: string[];
  en: string;
  pt: string;
  name?: { en: string; pt: string };
  /** Profanados: lorde do Abismo (amanamu, kurgal, ulaman). */
  lord?: string;
  /** Essências: a essência que dá este modificador. */
  essence?: { en: string; pt: string };
  perfect?: boolean;
  alloy?: boolean;
  removes?: boolean;
  req?: number;
  items?: string[];
}

export interface CraftClassData {
  slug: string;
  group: string;
  kind: string;
  attr: string;
  code: string;
  title: { en: string; pt: string };
  bases: CraftBase[];
  mods: CraftRow[];
  essences: CraftRow[];
  desecrated: CraftRow[];
  /** Alloys (Temple): guardam o modificador garantido por classe. */
  alloys: CraftRow[];
  /** Runas, núcleos de alma e ídolos que cabem nos soquetes. */
  sockets: CraftSocket[];
  /** Outras fontes de modificador (influências, Árvore Gênese, Otherworldly, implícitos). */
  sources: CraftSource[];
}

export interface CraftSocket {
  name: { en: string; pt: string };
  fam: string;
  en: string;
  pt: string;
}

export interface CraftSource {
  id: string;
  title: { en: string; pt: string };
  rows: CraftRow[];
}

export interface CraftIndex {
  source: string;
  generated: string;
  classes: { slug: string; group: string; kind: string; attr: string; title: { en: string; pt: string }; bases: number }[];
}

export type Rarity = 'normal' | 'magic' | 'rare';

export interface CraftMod {
  uid: number;
  row: CraftRow;
  /** Valores rolados, na ordem das faixas "(a—b)" do texto. */
  vals: number[];
  src: 'explicit' | 'essence' | 'desecrated';
  fractured: boolean;
  /** Profanado ainda não revelado (ocupa a vaga; `row.gen` diz o lado). */
  unrevealed?: boolean;
  /** Profanado com Altered Collarbone: pode revelar modificadores Otherworldly. */
  altered?: boolean;
  /** Osso Ancient: a revelação só oferece modificadores a partir deste nível. */
  minLvl?: number;
  /** Presságio do Abismo usado na profanação: uma das opções da revelação será deste lorde. */
  lord?: string;
}

export interface CraftItem {
  slug: string;
  base: CraftBase;
  ilvl: number;
  rarity: Rarity;
  mods: CraftMod[];
  corrupted?: boolean;
  /** Quantidade de soquetes e o que está encaixado neles. */
  sockets: number;
  socketed: CraftSocket[];
}

/** Ações de material. */
export type Action = 'transmute' | 'augment' | 'regal' | 'alchemy' | 'chaos' | 'exalt' | 'annul' | 'divine' | 'fracture' | 'essence' | 'desecrate' | 'flux' | 'socket';

export interface Material {
  /** Identificador estável (ex.: 'exalt:greater', 'essence:Lesser Essence of Abrasion'). */
  id: string;
  action: Action;
  /** Nome em inglês do item do jogo (para ícone, preço e nome em português). */
  name: string;
  /** Greater/Perfect: só rola modificadores a partir deste nível. */
  minLvl: number;
  tier: 'lesser' | 'normal' | 'greater' | 'perfect' | 'corrupted' | 'alloy';
  /** Essências: a linha de modificador garantida. */
  row?: CraftRow;
  /** Ossos: nível máximo do item (Gnawed). */
  maxIlvl?: number;
  /** Altered Collarbone: a revelação também oferece modificadores Otherworldly. */
  altered?: boolean;
  /** Fluxos: famílias convertidas e a família de destino. */
  flux?: { from: string[]; to: string };
  /** Soquetáveis: o efeito que entra no soquete. */
  socket?: CraftSocket;
}

export interface Omen {
  id: string;
  name: string;
  /** O que ele muda. */
  effect: 'sinistral' | 'dextral' | 'whittling' | 'greater' | 'light' | 'homogenising' | 'putrefaction' | 'echoes' | 'kurgal' | 'amanamu' | 'ulaman';
  /** Ações em que pode ser usado ('reveal' = ao revelar profanados). */
  actions: (Action | 'reveal')[];
}

export type ApplyResult =
  | { ok: true; item: CraftItem; added: CraftMod[]; removed: CraftMod[]; rerolled: boolean }
  | { ok: false; key: string; params?: Record<string, string | number> };
