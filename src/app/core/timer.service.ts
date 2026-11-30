import { Injectable, computed, inject, signal } from '@angular/core';
import { bridge } from './bridge';
import { ConfigService } from './config.service';
import { DataService } from './data.service';
import { I18n } from './i18n/i18n';
import { LogWatcherService } from './log-watcher.service';
import { StateService } from './state.service';
import type { TimerRun } from './models';

export const TIMER_ACTS = 7; // Atos 1–4 + Interlúdios 1–3
const ENDGAME_ACT = 8;
const CSV_FILE = 'campanhas-poe2.csv';

export function formatSeconds(total: number): string {
  const s = Math.max(0, Math.floor(total));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(sec).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export type TimerReason = '' | 'manual' | 'focus' | 'afk' | 'hideout' | 'login';

/**
 * TimerService — cronômetro Total/Ato da campanha.
 * Pausa por: pausa manual, perda de foco do jogo, inatividade (AFK) e hideout (opcional).
 */
@Injectable({ providedIn: 'root' })
export class TimerService {
  private cfg = inject(ConfigService);
  private log = inject(LogWatcherService);
  private data = inject(DataService);
  private state = inject(StateService);
  private i18n = inject(I18n);

  readonly run = signal<TimerRun | null>(null);
  readonly currentAct = signal(1);
  readonly manualPause = signal(false);
  readonly history = signal<TimerRun[]>([]);
  readonly lastCsv = signal<string | null>(null);

  private lastTick = Date.now();

  /** Motivo pelo qual o cronômetro não está contando agora ('' = contando). */
  readonly pauseReason = computed<TimerReason>(() => {
    const t = this.cfg.config().timer;
    const env = this.log.env();
    if (this.manualPause()) return 'manual';
    if (this.log.onLoginScreen()) return 'login';
    if (t.pauseInHideout && this.data.isHideout(this.log.areaId())) return 'hideout';
    if (t.pauseOnFocusLoss && env.focusDetection && !env.poeFocused) return 'focus';
    if (t.pauseAfk && env.idleSec >= t.afkSeconds) return 'afk';
    return '';
  });

  readonly status = computed<'idle' | 'running' | 'paused' | 'finished'>(() => {
    const r = this.run();
    if (!r) return 'idle';
    if (r.finished) return 'finished';
    return this.pauseReason() ? 'paused' : 'running';
  });

  readonly actSeconds = computed(() => {
    const r = this.run();
    if (!r) return 0;
    return r.finished ? r.acts[TIMER_ACTS - 1] ?? 0 : r.acts[this.currentAct() - 1] ?? 0;
  });
  readonly totalSeconds = computed(() => (this.run()?.acts ?? []).reduce((a, b) => a + b, 0));
  readonly totalLabel = computed(() => formatSeconds(this.totalSeconds()));
  readonly actLabel = computed(() => formatSeconds(this.actSeconds()));

  init(): void {
    const st = this.state.get().timer;
    this.run.set(st.run);
    this.currentAct.set(st.currentAct || 1);
    this.manualPause.set(!!st.manualPause);
    this.history.set(this.state.get().history);

    this.log.areaEntered$.subscribe((ev) => this.onArea(ev.areaId));
    this.lastTick = Date.now();
    setInterval(() => this.tick(), 1000);
  }

  start(): void {
    if (this.run() && !this.run()!.finished) {
      this.manualPause.set(false);
      this.persist();
      return;
    }
    const act = Math.min(TIMER_ACTS, Math.max(1, this.data.actOf(this.log.areaId()) ?? 1));
    this.run.set({ id: crypto.randomUUID(), startedAt: new Date().toISOString(), acts: Array(TIMER_ACTS).fill(0), finished: false });
    this.currentAct.set(act);
    this.manualPause.set(false);
    this.persist(true);
  }

  togglePause(): void {
    if (!this.run()) return this.start();
    this.manualPause.update((v) => !v);
    this.persist(true);
  }

  reset(): void {
    this.run.set(null);
    this.currentAct.set(1);
    this.manualPause.set(false);
    this.persist(true);
  }

  private tick(): void {
    const now = Date.now();
    // Limita o incremento para não somar o tempo em que o PC dormiu/travou.
    const delta = Math.min(2, (now - this.lastTick) / 1000);
    this.lastTick = now;
    const r = this.run();
    if (!this.cfg.config().timer.enabled || !r || r.finished || this.pauseReason()) return;
    const acts = [...r.acts];
    acts[this.currentAct() - 1] += delta;
    this.run.set({ ...r, acts });
    this.persist();
  }

  private onArea(areaId: string): void {
    const t = this.cfg.config().timer;
    if (t.enabled && t.autoStart && areaId === 'g1_1' && (!this.run() || this.run()!.finished)) {
      this.start();
      return;
    }
    const r = this.run();
    if (!r || r.finished) return;
    const act = this.data.actOf(areaId);
    if (!act) return;
    if (act >= ENDGAME_ACT) {
      this.finish();
      return;
    }
    if (act > this.currentAct()) {
      // Novo ato: fecha o split do ato anterior e exporta o CSV.
      this.currentAct.set(act);
      this.persist(true);
      void this.exportCsv();
    }
  }

  private finish(): void {
    const r = this.run();
    if (!r) return;
    const done = { ...r, finished: true };
    this.run.set(done);
    this.history.update((h) => [done, ...h.filter((x) => x.id !== done.id)].slice(0, 50));
    this.persist(true);
    void this.exportCsv();
  }

  private persist(immediate = false): void {
    this.state.update((s) => {
      s.timer = { run: this.run(), currentAct: this.currentAct(), manualPause: this.manualPause() };
      s.history = this.history();
    }, immediate);
  }

  /** CSV com uma linha por run (a run atual incluída), separado por ';' para o Excel em pt-BR. */
  async exportCsv(): Promise<string> {
    const header = [this.i18n.t('timer.csv.date'), ...Array.from({ length: TIMER_ACTS }, (_, i) => this.i18n.actLabel(i + 1)), this.i18n.t('timer.total'), this.i18n.t('timer.csv.done')];
    const runs = [...this.history()];
    const cur = this.run();
    if (cur && !runs.some((r) => r.id === cur.id)) runs.unshift(cur);
    const rows = runs.map((r) => {
      const date = new Date(r.startedAt).toLocaleString(this.i18n.locale());
      const acts = r.acts.map((s) => (s > 0 ? formatSeconds(s) : ''));
      const total = formatSeconds(r.acts.reduce((a, b) => a + b, 0));
      return [date, ...acts, total, r.finished ? this.i18n.t('timer.csv.yes') : this.i18n.t('timer.csv.no')];
    });
    const csv = [header, ...rows].map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const file = await bridge.files.saveCsv(CSV_FILE, csv);
    this.lastCsv.set(file);
    return file;
  }
}
