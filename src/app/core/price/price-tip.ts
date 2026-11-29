/**
 * Prévia do item de um anúncio (aparece ao passar o mouse na lista de preços, como no Exiled Exchange 2).
 * Converte o item que o site de trade devolve num formato simples, que a janela de prévia desenha.
 */

/** Item como vem de /api/trade2/fetch (só os campos usados). */
export interface TradeItem {
  name?: string;
  typeLine?: string;
  baseType?: string;
  rarity?: string;
  frameType?: number;
  ilvl?: number;
  icon?: string;
  w?: number;
  h?: number;
  corrupted?: boolean;
  mirrored?: boolean;
  sanctified?: boolean;
  identified?: boolean;
  stackSize?: number;
  maxStackSize?: number;
  properties?: TradeProp[];
  requirements?: TradeProp[];
  sockets?: unknown[];
  socketedItems?: { typeLine?: string; baseType?: string }[];
  enchantMods?: TradeMod[];
  runeMods?: TradeMod[];
  implicitMods?: TradeMod[];
  fracturedMods?: TradeMod[];
  desecratedMods?: TradeMod[];
  explicitMods?: TradeMod[];
  craftedMods?: TradeMod[];
  mutatedMods?: TradeMod[];
  descrText?: string;
  secDescrText?: string;
  flavourText?: string[];
  note?: string;
  extended?: { dps?: number; pdps?: number; edps?: number };
}

/** O site devolve o modificador como texto (formato antigo) ou como objeto { description, mods: [{ tier }] }. */
export type TradeMod = string | { description?: string; text?: string; mods?: { tier?: string }[] };

interface TradeProp {
  name: string;
  values?: [string, number][];
  displayMode?: number;
}

export type TipKind = 'prop' | 'req' | 'socket' | 'enchant' | 'rune' | 'implicit' | 'explicit' | 'fractured' | 'desecrated' | 'crafted' | 'state' | 'desc' | 'flavour';

export interface TipLine {
  kind: TipKind;
  /** Parte em cinza (nome da propriedade). */
  label?: string;
  /** Parte em destaque (valor); `tone` escolhe a cor (1 = aumentado, 4 fogo, 5 gelo, 6 raio, 7 caos). */
  text: string;
  tone?: number;
  /** Tier do modificador (P1, S3...). */
  tier?: string;
}

export interface TipItem {
  icon: string;
  title: string[];
  rarity: 'normal' | 'magic' | 'rare' | 'unique' | 'currency' | 'gem';
  sections: TipLine[][];
}

/** "[Resistances|Fire Resistance]" → "Fire Resistance"; "[Armour]" → "Armour". */
export function cleanMarkup(t: string): string {
  return String(t ?? '')
    .replace(/\[([^\]|]*)\|([^\]]*)\]/g, '$2')
    .replace(/\[([^\]]*)\]/g, '$1')
    .trim();
}

function rarityOf(it: TradeItem): TipItem['rarity'] {
  const r = String(it.rarity ?? '').toLowerCase();
  if (r === 'magic' || r === 'rare' || r === 'unique' || r === 'gem' || r === 'currency') return r;
  switch (it.frameType) {
    case 1:
      return 'magic';
    case 2:
      return 'rare';
    case 3:
      return 'unique';
    case 4:
      return 'gem';
    case 5:
      return 'currency';
    default:
      return 'normal';
  }
}

function propLine(p: TradeProp, kind: 'prop' | 'req'): TipLine | null {
  const vals = (p.values ?? []).map((v) => cleanMarkup(String(v[0])));
  const tone = p.values?.find((v) => v[1] !== 0)?.[1];
  const name = cleanMarkup(p.name);
  if (p.displayMode === 3) {
    // Formato com {0}, {1}...: o texto inteiro é o valor.
    return { kind, text: name.replace(/\{(\d+)\}/g, (_m, i: string) => vals[Number(i)] ?? ''), tone };
  }
  if (!vals.length) return name ? { kind, text: name } : null;
  if (p.displayMode === 1) return { kind, text: vals.join(', '), label: ' ' + name, tone };
  return { kind, label: name + ': ', text: vals.join(', '), tone };
}

/** Constrói a prévia a partir do item do anúncio; `null` se não houver o que mostrar. */
export function toTip(it: TradeItem | undefined | null): TipItem | null {
  if (!it) return null;
  const rarity = rarityOf(it);
  const title = [it.name, it.typeLine || it.baseType].filter((x): x is string => !!x && !!x.trim()).map(cleanMarkup);
  if (!title.length) return null;
  const sections: TipLine[][] = [];
  const push = (lines: (TipLine | null)[]): void => {
    const l = lines.filter((x): x is TipLine => !!x && !!x.text);
    if (l.length) sections.push(l);
  };

  const props = (it.properties ?? []).map((p) => propLine(p, 'prop'));
  if (it.stackSize) props.push({ kind: 'prop', label: 'Stack Size: ', text: `${it.stackSize}${it.maxStackSize ? '/' + it.maxStackSize : ''}` });
  push(props);

  const reqs = (it.requirements ?? []).map((p) => propLine(p, 'req'));
  if (reqs.some((r) => r)) {
    const parts = (it.requirements ?? []).map((p) => `${cleanMarkup(p.name)} ${(p.values ?? []).map((v) => cleanMarkup(String(v[0]))).join(', ')}`.trim());
    push([{ kind: 'req', label: 'Requires: ', text: parts.join(', ') }]);
  }
  if (it.ilvl) push([{ kind: 'prop', label: 'Item Level: ', text: String(it.ilvl) }]);
  if (it.sockets?.length) {
    const socketed = (it.socketedItems ?? []).map((s) => cleanMarkup(s.typeLine || s.baseType || '')).filter(Boolean);
    push([{ kind: 'socket', label: 'Sockets: ', text: `${it.sockets.length}${socketed.length ? ' (' + socketed.join(', ') + ')' : ''}` }]);
  }
  const mods = (list: TradeMod[] | undefined, kind: TipKind): TipLine[] =>
    (list ?? []).map((m) => {
      if (typeof m === 'string') return { kind, text: cleanMarkup(m) };
      const tier = (m.mods ?? []).map((x) => x.tier).filter(Boolean).join(' + ');
      return { kind, text: cleanMarkup(String(m.description ?? m.text ?? '')), ...(tier ? { tier } : {}) };
    });
  push(mods(it.enchantMods, 'enchant'));
  push(mods(it.runeMods, 'rune'));
  push(mods(it.implicitMods, 'implicit'));
  push([...mods(it.fracturedMods, 'fractured'), ...mods(it.desecratedMods, 'desecrated'), ...mods(it.mutatedMods, 'desecrated'), ...mods(it.explicitMods, 'explicit'), ...mods(it.craftedMods, 'crafted')]);
  push([it.descrText ? { kind: 'desc', text: cleanMarkup(it.descrText) } : null, it.secDescrText ? { kind: 'desc', text: cleanMarkup(it.secDescrText) } : null]);
  push((it.flavourText ?? []).map((f) => ({ kind: 'flavour' as const, text: cleanMarkup(f) })));
  const states: TipLine[] = [];
  if (it.corrupted) states.push({ kind: 'state', text: 'Corrupted', tone: 9 });
  if (it.sanctified) states.push({ kind: 'state', text: 'Sanctified', tone: 9 });
  if (it.mirrored) states.push({ kind: 'state', text: 'Mirrored', tone: 1 });
  if (it.identified === false) states.push({ kind: 'state', text: 'Unidentified', tone: 9 });
  push(states);

  const icon = typeof it.icon === 'string' && it.icon.startsWith('https://web.poecdn.com/') ? it.icon : '';
  return { icon, title, rarity, sections };
}
