import { Injectable, computed, signal } from '@angular/core';
import type { AreaInfo, FlatStep, GemInfo, GuideFile } from './models';
import type { MapModDef } from './map-parser';

@Injectable({ providedIn: 'root' })
export class DataService {
  readonly areas = signal<AreaInfo[]>([]);
  readonly gems = signal<GemInfo[]>([]);
  readonly guide = signal<GuideFile | null>(null);
  readonly mapMods = signal<MapModDef[]>([]);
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
    this.mapMods.set(mapMods.mods);
    this.areas.set(areas.areas);
    this.gems.set(gems.gems);
    this.guide.set(guide);
    this.loaded.set(true);
  }

  area(id: string | null | undefined): AreaInfo | undefined {
    return id ? this.areaMap().get(id.toLowerCase()) : undefined;
  }

  areaName(id: string | null | undefined): string {
    if (!id) return '';
    return this.area(id)?.name ?? id;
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
