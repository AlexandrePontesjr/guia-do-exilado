import { Injectable, inject, signal } from '@angular/core';
import { bridge } from '../bridge';
import { IconsService } from '../icons.service';
import type { CraftClassData, CraftIndex, CraftItem, Omen } from './craft-types';

const CDN = 'https://web.poecdn.com';
const CACHE_KEY = 'gde.craft.prices.v1';
const CACHE_MS = 6 * 60 * 60 * 1000;

/** Estado da bancada, guardado aqui para sobreviver à troca de aba do app (o componente é recriado a cada visita). */
export interface CraftSession {
  slug: string;
  baseName: string;
  ilvl: number;
  item: CraftItem | null;
  history: { item: CraftItem; used: Record<string, number>; label: string }[];
  used: Record<string, number>;
  omens: Omen[];
  keepOmens: boolean;
  repeat: number;
}

export interface MaterialInfo {
  icon: string;
  /** Preço em Exalted (poe.ninja); null = sem cotação. */
  ex: number | null;
}

/**
 * Dados do simulador de Craft: lista de classes e uma classe por vez (public/data/craft, gerado pelo script do PoE2DB),
 * mais ícones e preços das moedas, essências e presságios (poe.ninja, o mesmo da Economia). Sem rede, o craft funciona sem ícones e sem preço.
 */
@Injectable({ providedIn: 'root' })
export class CraftDataService {
  readonly index = signal<CraftIndex | null>(null);
  readonly error = signal('');
  /** Ícone e preço por nome do item em inglês (minúsculas). */
  readonly info = signal<Record<string, MaterialInfo>>({});
  readonly pricesReady = signal(false);
  /** Última bancada de craft (null = nunca usada nesta sessão). */
  session: CraftSession | null = null;
  /** Sobe quando o mapa de ícones locais chega (para a tela reler os ícones). */
  readonly localReady = signal(0);
  private readonly classes = new Map<string, Promise<CraftClassData>>();
  private pricesStarted = false;
  /** Divine em Exalted (para mostrar o total também em Divine). */
  readonly exPerDivine = signal(0);

  private readonly icons = inject(IconsService);

  constructor() {
    void this.icons.load().then(() => this.localReady.update((n) => n + 1));
    // Ícones e preços da última vez: aparecem na hora (a atualização chega logo depois).
    try {
      const c = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') as { at: number; info: Record<string, MaterialInfo>; ex: number } | null;
      if (c && Date.now() - c.at < CACHE_MS) {
        this.info.set(c.info);
        this.exPerDivine.set(c.ex);
      }
    } catch {
      /* sem cache */
    }
  }

  async loadIndex(): Promise<void> {
    if (this.index()) return;
    try {
      this.index.set(await fetch('data/craft/index.json').then((r) => r.json()));
    } catch {
      this.error.set('index');
    }
  }

  /** Uma classe (cada arquivo tem de 70 a 120 KB; fica em memória depois da 1ª vez). */
  loadClass(slug: string): Promise<CraftClassData> {
    let p = this.classes.get(slug);
    if (!p) {
      p = fetch(`data/craft/${slug}.json`).then((r) => {
        if (!r.ok) throw new Error(slug);
        return r.json() as Promise<CraftClassData>;
      });
      this.classes.set(slug, p);
      p.catch(() => this.classes.delete(slug));
    }
    return p;
  }

  info1(name: string): MaterialInfo | undefined {
    return this.info()[name.toLowerCase()];
  }

  /** O primeiro ícone que existir entre os nomes (Lesser, Normal, Greater...: o poe.ninja nem sempre tem todos). */
  iconAny(names: string[]): string {
    for (const n of names) {
      const i = this.iconOf(n);
      if (i) return i;
    }
    return '';
  }

  /** Ícone do material: poe.ninja; os Alloys (que o poe.ninja não lista) usam a imagem do PoE2DB. */
  iconOf(name: string): string {
    this.localReady();
    const local = this.icons.get(name);
    if (local) return local;
    if (/Alloy$/.test(name)) return this.icons.get('Sovereign Alloy');
    return this.info1(name)?.icon ?? '';
  }

  /** Cotações do poe.ninja (uma vez por sessão). */
  loadPrices(): void {
    if (this.pricesStarted) return;
    this.pricesStarted = true;
    void this.fetchPrices();
  }

  private async fetchPrices(): Promise<void> {
    try {
      const l = await bridge.price.leagues();
      if (!l.ok) return;
      const out: Record<string, MaterialInfo> = { ...this.info() };
      // Todas as categorias ao mesmo tempo; cada uma aparece na tela assim que chega.
      await Promise.all(
        ['Currency', 'Essences', 'Ritual', 'Abyss', 'Expedition', 'Runes', 'SoulCores', 'Idols'].map(async (kind) => {
          try {
            const r = await bridge.price.ninja(l.data.suggested, kind);
            if (!r.ok || !r.data) return;
            const exRate = r.data.rates['exalted'] ?? 0;
            if (kind === 'Currency' && exRate) this.exPerDivine.set(exRate);
            for (const line of Object.values(r.data.lines)) out[line.name.toLowerCase()] = { icon: line.image ? CDN + line.image : '', ex: exRate ? line.value * exRate : null };
            this.info.set({ ...out });
          } catch {
            /* esta categoria fica sem ícone */
          }
        }),
      );
      this.pricesReady.set(true);
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), info: out, ex: this.exPerDivine() }));
      } catch {
        /* sem espaço */
      }
    } catch {
      /* sem ícones e preços */
    }
  }
}
