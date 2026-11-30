import { Injectable, computed, inject, signal } from '@angular/core';
import { I18n } from '../i18n/i18n';

export type BuildPurpose = 'league-start' | 'endgame';
export type ContentLang = 'pt-BR' | 'en';
export type BuildStatus = 'current' | 'waiting' | 'old';

export interface BuildCreator {
  id: string;
  name: string;
  youtube: string;
  twitch: string;
  mobalytics: string;
  maxroll: string;
}

export type BuildLinkType = 'mobalytics' | 'maxroll' | 'video' | 'pob';

/** Um guia/atalho do criador para a build (ex.: "Guia de leveling" no Mobalytics). */
export interface BuildLink {
  type: BuildLinkType;
  label: string;
  labelEn?: string;
  url: string;
}

export interface BuildEntry {
  id: string;
  name: string;
  /** Classe e ascendência: nomes oficiais em inglês (como no jogo). */
  class: string;
  ascendancy: string;
  skill: string;
  summary: string;
  /** Resumo em inglês (usado com a interface em inglês). */
  summaryEn?: string;
  purposes: BuildPurpose[];
  /** Idiomas dos guias do criador para esta build. */
  languages: ContentLang[];
  creator: string;
  /** Imagem em public/ (ex.: builds/ice-shot.webp). Vazio = arte padrão. */
  image: string;
  /** Opcionais: só aparecem quando preenchidos. */
  status?: BuildStatus;
  league?: string;
  playstyle?: string;
  damage?: string;
  investment?: string;
  difficulty?: string;
  difficultyEn?: string;
  links: BuildLink[];
}

interface Catalog {
  creators: BuildCreator[];
  builds: BuildEntry[];
}

const KEY = 'gde.builds.v1';

const str = (v: unknown, max = 200): string => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max) : '');
/** Só aceita endereços https (o app só abre esses) e de tamanho razoável. */
const url = (v: unknown): string => {
  const s = str(v, 400);
  return /^https:\/\/[^\s]+$/.test(s) ? s : '';
};
const list = <T extends string>(v: unknown, allowed: readonly T[]): T[] => (Array.isArray(v) ? v.filter((x): x is T => allowed.includes(x as T)) : []);

/** Confere e limpa o catálogo (arquivo do próprio app; a conferência protege contra erro de digitação). */
function parse(raw: unknown): Catalog {
  const r = (raw ?? {}) as { creators?: unknown[]; builds?: unknown[] };
  const creators: BuildCreator[] = (Array.isArray(r.creators) ? r.creators : []).map((c) => {
    const o = (c ?? {}) as Record<string, unknown>;
    return { id: str(o['id'], 40), name: str(o['name'], 60), youtube: url(o['youtube']), twitch: url(o['twitch']), mobalytics: url(o['mobalytics']), maxroll: url(o['maxroll']) };
  });
  const builds: BuildEntry[] = (Array.isArray(r.builds) ? r.builds : [])
    .map((b) => {
      const o = (b ?? {}) as Record<string, unknown>;
      const links: BuildLink[] = (Array.isArray(o['links']) ? o['links'] : [])
        .map((l) => {
          const x = (l ?? {}) as Record<string, unknown>;
          const type = x['type'];
          return { type: type as BuildLinkType, label: str(x['label'], 60), labelEn: str(x['labelEn'], 60) || undefined, url: url(x['url']) };
        })
        .filter((l) => ['mobalytics', 'maxroll', 'video', 'pob'].includes(l.type) && l.url)
        .slice(0, 8);
      const status = o['status'];
      const image = str(o['image'], 120);
      return {
        id: str(o['id'], 60),
        name: str(o['name'], 80),
        class: str(o['class'], 40),
        ascendancy: str(o['ascendancy'], 60),
        skill: str(o['skill'], 80),
        summary: str(o['summary'], 240),
        summaryEn: str(o['summaryEn'], 240) || undefined,
        purposes: list(o['purposes'], ['league-start', 'endgame'] as const),
        languages: list(o['languages'], ['pt-BR', 'en'] as const),
        creator: str(o['creator'], 40),
        // Imagem só de dentro do app (caminho relativo), nunca de endereço externo.
        image: /^[\w\-./]+$/.test(image) && !image.includes('..') ? image : '',
        status: status === 'current' || status === 'waiting' || status === 'old' ? status : undefined,
        league: str(o['league'], 60) || undefined,
        playstyle: str(o['playstyle'], 60) || undefined,
        damage: str(o['damage'], 60) || undefined,
        investment: str(o['investment'], 60) || undefined,
        difficulty: str(o['difficulty'], 60) || undefined,
        difficultyEn: str(o['difficultyEn'], 60) || undefined,
        links,
      } satisfies BuildEntry;
    })
    .filter((b) => b.id && b.name);
  return { creators, builds };
}

/**
 * Catálogo de builds de criadores (arquivo public/data/builds.json, empacotado com o app) e favoritas do jogador
 * (guardadas só neste computador). O app não monta builds: só mostra e leva ao conteúdo do criador.
 */
@Injectable({ providedIn: 'root' })
export class BuildsService {
  private readonly catalog = signal<Catalog>({ creators: [], builds: [] });
  readonly loaded = signal(false);
  private readonly i18n = inject(I18n);
  /** Catálogo no idioma da interface: com o inglês, resumo, dificuldade e rótulos dos links vêm dos campos *En. */
  readonly builds = computed(() => {
    const list = this.catalog().builds;
    if (this.i18n.lang() !== 'en') return list;
    return list.map((b) => ({ ...b, summary: b.summaryEn ?? b.summary, difficulty: b.difficultyEn ?? b.difficulty, links: b.links.map((l) => ({ ...l, label: l.labelEn ?? l.label })) }));
  });
  readonly favs = signal<string[]>(this.loadFavs());

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      const res = await fetch('data/builds.json');
      this.catalog.set(parse(await res.json()));
    } catch {
      this.catalog.set({ creators: [], builds: [] });
    }
    this.loaded.set(true);
  }

  creator(id: string): BuildCreator | undefined {
    return this.catalog().creators.find((c) => c.id === id);
  }

  isFav(id: string): boolean {
    return this.favs().includes(id);
  }

  toggleFav(id: string): void {
    this.favs.update((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));
    try {
      localStorage.setItem(KEY, JSON.stringify(this.favs()));
    } catch {
      /* sem espaço */
    }
  }

  private loadFavs(): string[] {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown;
      return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  }
}
