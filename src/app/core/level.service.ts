import { Injectable, computed, inject } from '@angular/core';
import { DataService } from './data.service';
import { LogWatcherService } from './log-watcher.service';
import type { LevelState } from './models';

/**
 * Indicador de nível da área (over/under-level), calculado só com dados do log:
 * nível do personagem ("is now level") e nível da área ("Generating level N").
 * Faixa de segurança igual à usada pelo Exile-UI para o PoE2: 3 + nível/16.
 */
@Injectable({ providedIn: 'root' })
export class LevelService {
  private log = inject(LogWatcherService);
  private data = inject(DataService);

  readonly charLevel = computed(() => this.log.level());
  readonly areaLevel = computed(() => (this.data.isTown(this.log.areaId()) ? null : this.log.areaLevel()));

  readonly diff = computed<number | null>(() => {
    const c = this.charLevel();
    const a = this.areaLevel();
    return c == null || a == null ? null : c - a;
  });

  readonly state = computed<LevelState>(() => {
    const d = this.diff();
    const c = this.charLevel();
    if (d == null || c == null) return 'none';
    if (d > 0) return d === 1 ? 'warn' : 'danger';
    const gap = 3 + Math.floor(c / 16) - Math.abs(d);
    if (gap > 0) return 'ok';
    if (gap === 0) return 'edge';
    return gap === -1 ? 'warn' : 'danger';
  });

  readonly diffLabel = computed(() => {
    const d = this.diff();
    if (d == null) return '';
    return d > 0 ? `+${d}` : String(d);
  });

  readonly stateKey = computed(() => {
    const d = this.diff();
    const s = this.state();
    if (s === 'none') return 'level.none';
    if (s === 'ok') return 'level.ok';
    if (s === 'edge') return 'level.edge';
    return (d ?? 0) > 0 ? 'level.over' : 'level.under';
  });

  /** Faixa recomendada (min–max) para a área atual, quando conhecida. */
  readonly recommended = computed(() => {
    const a = this.data.area(this.log.areaId());
    if (!a || a.levelMin == null) return '';
    return a.levelMax != null && a.levelMax !== a.levelMin ? `${a.levelMin}–${a.levelMax}` : `${a.levelMin}`;
  });
}
