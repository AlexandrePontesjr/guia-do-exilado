import { Injectable, inject } from '@angular/core';
import { ConfigService } from './config.service';
import { DataService } from './data.service';
import type { ParsedItem } from './item-parser';
import { MapInfo, parseMap } from './map-parser';
import { MAP_MOD_DEFAULT_RANKS } from './map-mods-pt';

export const RANK_COUNT = 5;

/** Notas dos modificadores de mapa (padrão + ajustes do jogador) e leitura de waystones. */
@Injectable({ providedIn: 'root' })
export class MapInfoService {
  private cfg = inject(ConfigService);
  private data = inject(DataService);

  rank(id: string): number {
    const custom = this.cfg.config().mapInfo.ranks[id];
    return custom ?? MAP_MOD_DEFAULT_RANKS[id] ?? 0;
  }

  isHidden(id: string): boolean {
    return !!this.cfg.config().mapInfo.hidden[id];
  }

  setRank(id: string, rank: number): void {
    this.cfg.update((c) => ({ ...c, mapInfo: { ...c.mapInfo, ranks: { ...c.mapInfo.ranks, [id]: rank } } }));
  }

  cycleRank(id: string): void {
    this.setRank(id, (this.rank(id) + 1) % RANK_COUNT);
  }

  setHidden(id: string, hidden: boolean): void {
    this.cfg.update((c) => ({ ...c, mapInfo: { ...c.mapInfo, hidden: { ...c.mapInfo.hidden, [id]: hidden } } }));
  }

  resetAll(): void {
    this.cfg.update((c) => ({ ...c, mapInfo: { ...c.mapInfo, ranks: {}, hidden: {} } }));
  }

  isMap(item: ParsedItem | null): boolean {
    return !!item && (/waystone/i.test(item.itemClass) || /waystone/i.test(item.base));
  }

  parse(item: ParsedItem): MapInfo {
    return parseMap(
      item,
      this.data.mapMods(),
      (id) => this.rank(id),
      (id) => this.isHidden(id),
    );
  }
}
