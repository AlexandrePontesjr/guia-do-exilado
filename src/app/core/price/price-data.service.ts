import { Injectable, signal } from '@angular/core';
import { bridge } from '../bridge';

/** Dados do site de trade (inglês), baixados pelo processo principal e guardados em disco por 12 h. */
interface RawStat {
  id: string;
  text: string;
  type: string;
}
interface RawStatGroup {
  id: string;
  entries: RawStat[];
}
interface RawStaticGroup {
  id: string;
  label: string | null;
  entries: { id: string; text: string; image?: string }[];
}

export interface StaticEntry {
  id: string;
  text: string;
  image: string;
  /** Grupo do trade; é também o tipo do poe.ninja (Currency, Fragments...). */
  group: string;
}

/** Normaliza um texto de modificador: números viram "#", sem "+" na frente. Igual para o item e para o site. */
export function normalizeStat(text: string): { key: string; values: number[] } {
  const values: number[] = [];
  const t = text
    .replace(/[+-]?\d+(?:\.\d+)?/g, (m) => {
      values.push(parseFloat(m));
      return '#';
    })
    .replace(/\+#/g, '#')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  return { key: t, values };
}

function normalizeTrade(text: string): string {
  return text.replace(/\+#/g, '#').replace(/\s+/g, ' ').trim().toLowerCase();
}

@Injectable({ providedIn: 'root' })
export class PriceDataService {
  readonly loaded = signal(false);
  private statByKey = new Map<string, Map<string, { id: string; text: string }>>();
  private staticByText = new Map<string, StaticEntry>();
  private staticById = new Map<string, StaticEntry>();
  private loading: Promise<string | null> | null = null;

  /** Carrega uma vez; devolve a mensagem de erro (ou null). */
  load(): Promise<string | null> {
    if (this.loaded()) return Promise.resolve(null);
    this.loading ??= this.doLoad().finally(() => (this.loading = null));
    return this.loading;
  }

  private async doLoad(): Promise<string | null> {
    const r = await bridge.price.data();
    if (!r.ok) return r.error;
    for (const g of r.data.stats as RawStatGroup[]) {
      for (const e of g.entries) {
        const key = normalizeTrade(e.text);
        let m = this.statByKey.get(key);
        if (!m) this.statByKey.set(key, (m = new Map()));
        if (!m.has(g.id)) m.set(g.id, { id: e.id, text: e.text });
      }
    }
    for (const g of r.data.static as RawStaticGroup[]) {
      for (const e of g.entries) {
        const entry: StaticEntry = { id: e.id, text: e.text, image: e.image ? 'https://web.poecdn.com' + e.image : '', group: g.id };
        this.staticByText.set(e.text.toLowerCase(), entry);
        this.staticById.set(e.id, entry);
      }
    }
    this.loaded.set(true);
    return null;
  }

  /** Id do site para um texto normalizado, preferindo os tipos na ordem dada. */
  statId(key: string, types: string[]): { id: string; text: string; type: string } | null {
    const m = this.statByKey.get(key);
    if (!m) return null;
    for (const t of types) {
      const hit = m.get(t);
      if (hit) return { ...hit, type: t };
    }
    return null;
  }

  currency(textOrId: string): StaticEntry | undefined {
    return this.staticByText.get(textOrId.toLowerCase()) ?? this.staticById.get(textOrId);
  }

}
