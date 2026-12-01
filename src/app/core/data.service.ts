import { CURRENT_WAYSTONE_MODS, MAP_PROP_MODS } from './map-mods-pt';
import { Injectable, computed, inject, signal } from '@angular/core';
import { ConfigService } from './config.service';
import { GAME_TERMS } from './game-terms';
import { swapGameTerms } from './game-text';
import type { AreaInfo, FlatStep, GemInfo, GuideFile } from './models';
import type { MapModDef } from './map-parser';

export interface CampaignBonus {
  act: number;
  cat: 'resist' | 'spirit' | 'passive' | 'vitals' | 'choice' | 'other';
  title: string;
  where: string;
  area: string | null;
  how: string;
  value?: number;
  options?: string[];
  warn?: string;
  /** Só depois de concluir tudo (último passo do ato). */
  atEnd?: boolean;
}

@Injectable({ providedIn: 'root' })
export class DataService {
  readonly areas = signal<AreaInfo[]>([]);
  readonly gems = signal<GemInfo[]>([]);
  private readonly guidePt = signal<GuideFile | null>(null);
  /** Inglês dos passos (por id): título e notas. Vazio até carregar. */
  private readonly guideEn = signal<Record<string, { title?: string; notes?: string[] }>>({});
  /** Guia da campanha no idioma da interface (o texto-base é em português; o inglês vem de data/en/guide.json). */
  readonly guide = computed<GuideFile | null>(() => {
    const g = this.guidePt();
    const en = this.guideEn();
    if (!g || this.cfg.config().ui?.lang !== 'en' || !Object.keys(en).length) return g;
    return { ...g, acts: g.acts.map((a) => ({ ...a, steps: a.steps.map((s) => (en[s.id] ? { ...s, title: en[s.id].title ?? s.title, notes: en[s.id].notes ?? s.notes } : s)) })) };
  });
  readonly mapMods = signal<MapModDef[]>([]);
  /** Bônus permanentes da campanha (guia da comunidade conferido com o poe2db). */
  private readonly bonusesPt = signal<CampaignBonus[]>([]);
  private readonly bonusesEn = signal<Partial<CampaignBonus>[]>([]);
  readonly bonuses = computed<CampaignBonus[]>(() => {
    const pt = this.bonusesPt();
    const en = this.bonusesEn();
    if (this.cfg.config().ui?.lang !== 'en' || en.length !== pt.length) return pt;
    return pt.map((b, i) => ({ ...b, ...en[i] }));
  });
  /** Nomes em português (poe2db): classes, bases, únicos e áreas, indexados pelo nome em inglês. */
  readonly namesPt = signal<{ classes: Record<string, string>; bases: Record<string, string>; uniques: Record<string, string>; areas: Record<string, string>; items: Record<string, string>; monsters: Record<string, string> }>({ classes: {}, bases: {}, uniques: {}, areas: {}, items: {}, monsters: {} });
  private cfg = inject(ConfigService);
  readonly loaded = signal(false);

  readonly areaMap = computed(() => new Map(this.areas().map((a) => [a.id, a])));

  readonly allSteps = computed<FlatStep[]>(() => {
    const g = this.guide();
    if (!g) return [];
    return g.acts.flatMap((a) => a.steps.map((s) => ({ ...s, act: a.act, draft: !!a.draft })));
  });

  async load(): Promise<void> {
    if (this.loaded()) return;
    const [areas, gems, guide, mapMods] = await Promise.all([
      fetch('data/areas.json').then((r) => r.json()),
      fetch('data/gems.json').then((r) => r.json()),
      fetch('data/guide.json').then((r) => r.json()),
      fetch('data/map-mods.json').then((r) => r.json()),
    ]);
    try {
      const n = await fetch('data/names-pt.json').then((r) => r.json());
      this.namesPt.set({ classes: n.classes ?? {}, bases: n.bases ?? {}, uniques: n.uniques ?? {}, areas: n.areas ?? {}, items: n.items ?? {}, monsters: n.monsters ?? {} });
    } catch {
      /* sem tradução: segue em inglês */
    }
    this.mapMods.set([
      ...MAP_PROP_MODS.map((p) => ({ id: p.id, type: 'props' as const, patterns: [], prop: p.key })),
      ...(mapMods.mods as MapModDef[]).map((m) => ({ ...m, legacy: m.id !== '000' && !CURRENT_WAYSTONE_MODS.has(m.id) })),
    ]);
    try {
      const b = await fetch('data/campaign-bonuses.json').then((r) => r.json());
      this.bonusesPt.set(b.bonuses ?? []);
    } catch {
      /* sem a lista: aba Recompensas fica vazia */
    }
    // Inglês da campanha (a interface em inglês usa estes textos; sem o arquivo, segue em português).
    try {
      const [g, b] = await Promise.all([fetch('data/en/guide.json').then((r) => r.json()), fetch('data/en/campaign-bonuses.json').then((r) => r.json())]);
      this.guideEn.set(g);
      this.bonusesEn.set(b);
    } catch {
      /* sem tradução: segue em português */
    }
    this.areas.set(areas.areas);
    this.gems.set(gems.gems);
    this.guidePt.set(guide);
    this.loaded.set(true);
  }

  area(id: string | null | undefined): AreaInfo | undefined {
    return id ? this.areaMap().get(id.toLowerCase()) : undefined;
  }

  areaName(id: string | null | undefined): string {
    if (!id) return '';
    const en = this.area(id)?.name ?? id;
    return this.gameName(en, 'areas');
  }

  /** Nome em português de um nome do jogo (inglês), se existir. */
  ptName(en: string, kind?: 'classes' | 'bases' | 'uniques' | 'areas' | 'items' | 'monsters'): string | undefined {
    const n = this.namesPt();
    if (!en) return undefined;
    if (kind) return n[kind][en];
    return n.uniques[en] ?? n.items[en] ?? n.monsters[en] ?? n.bases[en] ?? n.classes[en] ?? n.areas[en];
  }

  /** Formata um nome do jogo conforme a preferência: inglês, português ou os dois. */
  /** Nome do jogo no idioma escolhido (Configurações → Idioma): só inglês ou só português. */
  gameName(en: string, kind?: 'classes' | 'bases' | 'uniques' | 'areas' | 'items' | 'monsters'): string {
    if (this.namesMode() === 'en') return en;
    return this.ptName(en, kind) ?? en;
  }

  /** Termo do jogo (raridade, estado do item, categoria) no idioma escolhido para o jogo. */
  term(key: string): string {
    const t = GAME_TERMS[key];
    return t ? (this.namesMode() === 'pt' ? t.pt : t.en) : key;
  }

  namesMode(): 'en' | 'pt' {
    return this.cfg.config().ui?.gameNames === 'pt' ? 'pt' : 'en';
  }

  /** Pares inglês → português (áreas, chefes, itens), do maior para o menor, para traduzir texto livre do guia. */
  private readonly ptPairs = computed(() => {
    const n = this.namesPt();
    const pairs: [string, string][] = [];
    for (const dict of [n.areas, n.monsters, n.items, n.uniques])
      for (const [en, pt] of Object.entries(dict)) if (en.length > 3 && pt && pt !== en) pairs.push([en, pt]);
    const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return pairs
      .sort((a, b) => b[0].length - a[0].length)
      .map(([en, pt]) => ({ en, pt, re: new RegExp('(^|[^\\p{L}])' + esc(en) + '(?![\\p{L}])', 'gu') }));
  });

  /** Leva os nomes e termos do jogo citados no texto (guias, campanha, builds) para o idioma do jogo, qualquer que seja o idioma do texto. */
  localize(text: string): string {
    if (!text) return text;
    const mode = this.namesMode();
    const names = this.namesPt();
    if (names !== this.localizeNames || mode !== this.localizeMode) {
      this.localizeCache.clear();
      this.localizeNames = names;
      this.localizeMode = mode;
    }
    const hit = this.localizeCache.get(text);
    if (hit !== undefined) return hit;
    const done = this.localizeRaw(text, mode);
    if (this.localizeCache.size > 2000) this.localizeCache.clear();
    this.localizeCache.set(text, done);
    return done;
  }

  private localizeCache = new Map<string, string>();
  private localizeNames: unknown = null;
  private localizeMode = '';

  private localizeRaw(text: string, mode: 'en' | 'pt'): string {
    let out = text;
    if (mode === 'pt') {
      for (const { en, pt, re } of this.ptPairs()) {
        if (!out.includes(en)) continue;
        out = out.replace(re, (_m, pre: string) => pre + pt);
      }
    }
    return swapGameTerms(out, mode);
  }

  /** Ato (1..7) de uma área do log; 8 = endgame. */
  actOf(areaId: string | null | undefined): number | null {
    if (!areaId) return null;
    const a = this.area(areaId);
    if (a) return a.act;
    const m = /^c?_?g(\d)_/.exec(areaId) || /^p(\d)_/.exec(areaId);
    if (!m) return null;
    return areaId.startsWith('p') ? 4 + Number(m[1]) : Number(m[1]);
  }

  isTown(areaId: string | null | undefined): boolean {
    return !!areaId && (/_town$/.test(areaId) || /^hideout/.test(areaId));
  }

  isHideout(areaId: string | null | undefined): boolean {
    return !!areaId && /^hideout/i.test(areaId);
  }
}
