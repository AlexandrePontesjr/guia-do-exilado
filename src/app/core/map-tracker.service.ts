import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { LogWatcherService } from './log-watcher.service';

export interface AtlasMap {
  id: string;
  name: string;
  boss: string | null;
}

export interface MapRun {
  mapId: string;
  seed: string | null;
  /** Nível da área (do Client.txt). */
  level: number;
  /** Quando começou (epoch ms). */
  at: number;
  /** Segundos dentro do mapa (soma das idas e voltas da mesma instância). */
  secs: number;
  deaths: number;
}

const KEY = 'gde.maptracker.v1';
const MAX_RUNS = 2000;

/** Nome de chefe para exibir: "beira + ignagduk" → "Beira + Ignagduk"; "blackjaw2" → "Blackjaw". */
export function bossLabel(b: string | null): string {
  if (!b) return '';
  return b
    .replace(/\d+$/, '')
    .split(' ')
    .map((w) => (w === '+' || w === 'of' || w === 'the' ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}

/**
 * Lista de mapas/chefes e registro das passadas (tempo e mortes), tudo a partir do Client.txt
 * ("Generating level ..." e "has been slain"). Não lê a tela nem o jogo: só o texto que o próprio
 * jogo grava. Os dados ficam só neste computador.
 */
@Injectable({ providedIn: 'root' })
export class MapTrackerService {
  private log = inject(LogWatcherService);

  readonly maps = signal<AtlasMap[]>([]);
  private readonly byId = computed(() => new Map(this.maps().map((m) => [m.id, m])));

  readonly runs = signal<MapRun[]>(this.load());
  /** Mapa em que o jogador está agora (ou null). */
  readonly current = signal<AtlasMap | null>(null);

  private open: { run: MapRun; since: number } | null = null;

  constructor() {
    void fetch('data/atlas-maps.json')
      .then((r) => r.json())
      .then((d: { maps: AtlasMap[] }) => this.maps.set(d.maps))
      .catch(() => undefined);

    effect(() => {
      try {
        localStorage.setItem(KEY, JSON.stringify(this.runs().slice(-MAX_RUNS)));
      } catch {
        /* sem espaço: segue sem salvar */
      }
    });

    this.log.areaEntered$.subscribe((ev) => this.onArea(ev.areaId, ev.areaLevel, ev.seed));
    this.log.death$.subscribe(() => this.onDeath());
  }

  private load(): MapRun[] {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? (JSON.parse(raw) as MapRun[]) : [];
    } catch {
      return [];
    }
  }

  /** "mapaugury" → "augury"; a variante só do chefe ("_noboss") conta como o mesmo mapa. */
  private mapKey(areaId: string): string | null {
    const id = areaId.toLowerCase();
    if (!id.startsWith('map') || id.startsWith('maphideout')) return null;
    return id.slice(3).replace(/_noboss$/, '');
  }

  private onArea(areaId: string, level: number, seed: string | null): void {
    this.closeOpen();
    const key = this.mapKey(areaId);
    const map = key ? this.byId().get(key) : undefined;
    this.current.set(map ?? null);
    if (!map) return;
    const now = Date.now();
    // Voltou à mesma instância (portal): continua a passada anterior.
    const last = this.runs()[this.runs().length - 1];
    if (last && seed && last.seed === seed && last.mapId === map.id) {
      this.open = { run: last, since: now };
      return;
    }
    const run: MapRun = { mapId: map.id, seed, level, at: now, secs: 0, deaths: 0 };
    this.runs.update((l) => [...l, run]);
    this.open = { run, since: now };
  }

  private closeOpen(): void {
    if (!this.open) return;
    const { run, since } = this.open;
    this.open = null;
    const add = Math.round((Date.now() - since) / 1000);
    this.replace(run, { ...run, secs: run.secs + add });
  }

  private onDeath(): void {
    if (!this.open) return;
    const { run } = this.open;
    const next = { ...run, deaths: run.deaths + 1 };
    this.replace(run, next);
    this.open.run = next;
  }

  private replace(old: MapRun, next: MapRun): void {
    this.runs.update((l) => l.map((r) => (r === old ? next : r)));
  }

  /** Estatísticas de um mapa, só das passadas com nível de área >= minLevel. */
  statsOf(mapId: string, minLevel = 0): { runs: number; avgSecs: number; bestSecs: number; deathRuns: number; deaths: number } {
    const rs = this.runs().filter((r) => r.mapId === mapId && r.level >= minLevel && r.secs > 0);
    if (!rs.length) return { runs: 0, avgSecs: 0, bestSecs: 0, deathRuns: 0, deaths: 0 };
    const total = rs.reduce((a, r) => a + r.secs, 0);
    return {
      runs: rs.length,
      avgSecs: Math.round(total / rs.length),
      bestSecs: Math.min(...rs.map((r) => r.secs)),
      deathRuns: rs.filter((r) => r.deaths > 0).length,
      deaths: rs.reduce((a, r) => a + r.deaths, 0),
    };
  }

  clear(): void {
    this.runs.set([]);
  }
}
