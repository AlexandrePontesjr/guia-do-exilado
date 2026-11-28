import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { bridge } from '../../core/bridge';
import { ConfigService } from '../../core/config.service';
import { CampaignBonus, DataService } from '../../core/data.service';
import { GuideEngine } from '../../core/guide-engine.service';
import { I18n, TPipe } from '../../core/i18n/i18n';
import { LevelService } from '../../core/level.service';
import { LogWatcherService } from '../../core/log-watcher.service';
import type { FlatStep } from '../../core/models';
import { RewardsService } from '../../core/rewards.service';
import { TIMER_ACTS, TimerService, formatSeconds } from '../../core/timer.service';
import { GuideTextComponent, RewardLineComponent } from '../../shared/guide-text.component';
import { SceneComponent } from '../../shared/scene.component';
import { CampaignSettingsComponent } from '../../shared/feature-settings.component';
import { IconComponent } from '../../shared/icon.component';

type View = 'progress' | 'rewards' | 'perf' | 'settings';
type Cat = 'resist' | 'spirit' | 'passive' | 'vitals' | 'choice' | 'other';
const CATS: Cat[] = ['passive', 'spirit', 'resist', 'vitals', 'choice', 'other'];
const CAT_ICON: Record<Cat, string> = { resist: 'shield', spirit: 'spark', passive: 'route', vitals: 'heart', choice: 'sliders', other: 'gem' };

/**
 * Campanha: progressão (rota, etapa atual, informações da área), recompensas permanentes
 * e desempenho (cronômetro, tempos por ato e comparação com o melhor registro) numa aba só.
 */
@Component({
  selector: 'app-campaign',
  imports: [TPipe, IconComponent, GuideTextComponent, RewardLineComponent, SceneComponent, CampaignSettingsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './campaign.component.html',
  styleUrl: './campaign.component.scss',
})
export class CampaignComponent {
  protected guide = inject(GuideEngine);
  protected data = inject(DataService);
  protected level = inject(LevelService);
  protected log = inject(LogWatcherService);
  protected cfg = inject(ConfigService);
  protected i18n = inject(I18n);
  protected rewards = inject(RewardsService);
  protected timer = inject(TimerService);
  private router = inject(Router);

  protected readonly views: View[] = ['progress', 'rewards', 'perf', 'settings'];
  protected readonly viewIcon: Record<string, string> = { progress: 'route', rewards: 'gift', perf: 'timer', settings: 'gear' };
  protected readonly view = signal<View>((/[?&]tab=(rewards|perf|settings)/.exec(location.hash)?.[1] as View) ?? 'progress');
  protected readonly legend = signal(false);
  protected readonly toast = signal('');

  /** Ato exibido nas abas (segue o passo atual, mas o usuário pode espiar outros). */
  protected readonly viewAct = signal(1);
  protected readonly step = this.guide.current;
  protected readonly viewSteps = computed(() => this.guide.stepsOfAct(this.viewAct()));
  protected readonly acts = this.guide.acts;
  protected readonly cats = CATS;
  protected readonly catIcon = CAT_ICON;

  constructor() {
    effect(() => this.viewAct.set(this.guide.currentAct()));
  }

  /** Artes que não existem na pasta public/art (cai para a cena em SVG). */
  protected readonly artMissing = signal<ReadonlySet<string>>(new Set());

  /** Ilustração do ato: art/ato-<n>.webp (ver docs/ARTE_PROMPTS.md). */
  protected artUrl(act?: number): string | null {
    if (!act) return null;
    // O jogo tem 4 atos + 3 interlúdios (1–7); a cidade do endgame (ato 8 nos dados) usa a arte do Interlúdio 3.
    const file = `art/ato-${Math.min(act, 7)}.webp`;
    return this.artMissing().has(file) ? null : file;
  }

  protected artFailed(url: string): void {
    this.artMissing.update((s) => new Set(s).add(url));
  }

  protected areaName(id?: string): string {
    return this.data.areaName(id);
  }

  protected localize(text: string): string {
    return this.data.localize(text);
  }

  /** Recompensas importantes do passo (some quando não há nenhuma). */
  protected rewardList(s: FlatStep) {
    return (s.rewards ?? []).map((r) => this.rewards.forReward(r)).filter((r) => r.items.length);
  }

  /** Ícone da etapa na rota (legenda): chefe, opcional, cidade, NPC, deslocamento. */
  protected routeIcon(s: FlatStep): string {
    switch (s.kind) {
      case 'boss':
        return 'sword';
      case 'optional':
        return 'skull';
      case 'town':
        return 'bag';
      case 'travel':
        return 'compass';
      default:
        return this.isTown(s) ? 'bag' : 'chat';
    }
  }

  protected stepState(s: FlatStep): 'done' | 'current' | 'todo' {
    const idx = this.guide.steps().findIndex((x) => x.id === s.id);
    const cur = this.guide.index();
    return idx < cur ? 'done' : idx === cur ? 'current' : 'todo';
  }

  protected inArea(s: FlatStep): boolean {
    return this.log.areaId() === s.area;
  }

  /** Passo na cidade (onde há vendedor). */
  protected isTown(s: FlatStep): boolean {
    return s.kind === 'town' || /town/i.test(s.area ?? '');
  }

  protected readonly favCount = computed(() => this.cfg.config().regex.saved.filter((x) => x.fav && x.variants.length).length);

  /** Faixa de progresso por ato (I, II, III, IV, Int. I...): quanto de cada ato já foi concluído. */
  protected readonly strip = computed(() => {
    const all = this.guide.steps();
    const cur = this.guide.index();
    return this.guide.acts().map((act) => {
      const steps = all.filter((s) => s.act === act);
      const done = steps.filter((s) => all.indexOf(s) < cur).length;
      return { act, pct: steps.length ? (done / steps.length) * 100 : 0, current: this.guide.currentAct() === act };
    });
  });

  /** Nome curto do ato na faixa: I, II, III, IV, Int. I... */
  protected short(act: number): string {
    const rom = ['I', 'II', 'III', 'IV', 'I', 'II', 'III'][act - 1] ?? String(act);
    return act >= 5 ? (this.i18n.lang() === 'en' ? 'Int. ' : 'Int. ') + rom : rom;
  }

  protected stepAct(delta: number): void {
    const list = this.acts();
    const i = list.indexOf(this.viewAct());
    const next = list[i + delta];
    if (next) this.viewAct.set(next);
  }

  protected openRegex(): void {
    void this.router.navigateByUrl('/regex?tab=saved');
  }

  protected resetGuide(): void {
    if (confirm(this.i18n.t('campaign.resetConfirm'))) this.guide.reset();
  }

  /** Posição do passo atual na campanha inteira (0..n). */
  protected readonly pct = computed(() => {
    const n = this.guide.steps().length;
    return n ? ((this.guide.index() + 1) / n) * 100 : 0;
  });

  /* ---------------- Recompensas permanentes ---------------- */

  /** Posição (no guia inteiro) em que cada bônus é obtido: a primeira etapa da área dele no ato. */
  private pos(b: { act: number; area: string | null; atEnd?: boolean }): number {
    const all = this.data.allSteps();
    if (b.atEnd) {
      for (let i = all.length - 1; i >= 0; i--) if (all[i].act === b.act) return i;
    }
    const i = all.findIndex((s) => s.act === b.act && (s.area === b.area || s.target === b.area));
    if (i >= 0) return i;
    for (let k = all.length - 1; k >= 0; k--) if (all[k].act === b.act) return k;
    return 0;
  }

  /** Todos os bônus permanentes da campanha por tipo, marcados pelo progresso do guia. */
  protected readonly perm = computed(() => {
    const all = this.data.allSteps();
    const cur = this.step();
    const curPos = cur ? all.findIndex((s) => s.id === cur.id) : -1;
    const groups: Record<Cat, { b: CampaignBonus; done: boolean; stepId: string }[]> = { resist: [], spirit: [], passive: [], vitals: [], choice: [], other: [] };
    for (const b of this.data.bonuses()) {
      const p = this.pos(b);
      groups[b.cat].push({ b, done: p < curPos, stepId: all[p]?.id ?? '' });
    }
    const total = CATS.reduce((n, c) => n + groups[c].length, 0);
    const got = CATS.reduce((n, c) => n + groups[c].filter((x) => x.done).length, 0);
    const points = (c: Cat) => ({ got: groups[c].filter((x) => x.done).reduce((n, x) => n + (x.b.value ?? 0), 0), total: groups[c].reduce((n, x) => n + (x.b.value ?? 0), 0) });
    return { groups, total, got, passive: points('passive'), spirit: points('spirit') };
  });

  protected goToStep(id: string): void {
    this.guide.goTo(id);
    this.view.set('progress');
  }

  /* ---------------- Desempenho ---------------- */

  protected readonly perfActs = computed(() => {
    const all = this.guide.steps();
    const cur = this.guide.index();
    const run = this.timer.run();
    const best = this.best();
    return this.guide.acts().map((act) => {
      const steps = all.filter((s) => s.act === act);
      const done = steps.filter((s) => all.indexOf(s) < cur).length;
      const secs = act <= TIMER_ACTS ? (run?.acts[act - 1] ?? 0) : 0;
      const rec = act <= TIMER_ACTS ? (best?.acts[act - 1] ?? 0) : 0;
      return {
        act,
        total: steps.length,
        done,
        pct: steps.length ? (done / steps.length) * 100 : 0,
        current: this.guide.currentAct() === act,
        secs,
        time: secs > 0 ? formatSeconds(secs) : '—',
        rec,
        recTime: rec > 0 ? formatSeconds(rec) : '—',
        diff: secs > 0 && rec > 0 ? this.signed(secs - rec) : '—',
        diffNeg: secs > 0 && rec > 0 && secs < rec,
        diffPos: secs > 0 && rec > 0 && secs > rec,
      };
    });
  });

  /** Melhor campanha concluída (menor tempo total), se houver. */
  protected readonly best = computed(() => {
    const done = this.timer.history().filter((r) => r.finished);
    if (!done.length) return null;
    return done.reduce((a, b) => (a.acts.reduce((x, y) => x + y, 0) <= b.acts.reduce((x, y) => x + y, 0) ? a : b));
  });

  protected readonly bestTotal = computed(() => formatSeconds((this.best()?.acts ?? []).reduce((a, b) => a + b, 0)));

  protected readonly overallDiff = computed(() => {
    const best = this.best();
    const run = this.timer.run();
    if (!best || !run) return null;
    const rows = this.perfActs().filter((a) => a.secs > 0 && a.rec > 0);
    if (!rows.length) return null;
    const d = rows.reduce((n, a) => n + (a.secs - a.rec), 0);
    return { text: this.signed(d), neg: d < 0 };
  });

  /** Altura (%) das barras do gráfico: escala pelo maior tempo mostrado. */
  protected readonly bars = computed(() => {
    const rows = this.perfActs().filter((a) => a.secs > 0 || a.rec > 0);
    const max = Math.max(1, ...rows.flatMap((a) => [a.secs, a.rec]));
    return rows.map((a) => ({ act: a.act, cur: (a.secs / max) * 100, rec: (a.rec / max) * 100 }));
  });

  private signed(sec: number): string {
    return (sec < 0 ? '−' : '+') + formatSeconds(Math.abs(sec));
  }

  protected resetTimer(): void {
    if (confirm(this.i18n.t('timer.resetConfirm'))) this.timer.reset();
  }

  protected async exportCsv(): Promise<void> {
    const file = await this.timer.exportCsv();
    this.toast.set(this.i18n.t('timer.saved', { file }));
    setTimeout(() => this.toast.set(''), 3500);
  }

  protected openFolder(): void {
    void bridge.files.openExports();
  }
}
