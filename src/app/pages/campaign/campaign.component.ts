import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { bridge } from '../../core/bridge';
import { ConfigService } from '../../core/config.service';
import { DataService } from '../../core/data.service';
import { GuideEngine } from '../../core/guide-engine.service';
import { I18n, TPipe } from '../../core/i18n/i18n';
import { LevelService } from '../../core/level.service';
import { LogWatcherService } from '../../core/log-watcher.service';
import { TimerService, formatSeconds, TIMER_ACTS } from '../../core/timer.service';
import type { FlatStep } from '../../core/models';
import { IconComponent } from '../../shared/icon.component';
import { SceneComponent } from '../../shared/scene.component';
import { GuideTextComponent, RewardLineComponent } from '../../shared/guide-text.component';
import { RewardsService } from '../../core/rewards.service';

@Component({
  selector: 'app-campaign',
  imports: [TPipe, IconComponent, SceneComponent, GuideTextComponent, RewardLineComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './campaign.component.html',
  styleUrl: './campaign.component.scss',
})
export class CampaignComponent {
  protected guide = inject(GuideEngine);
  protected data = inject(DataService);
  protected timer = inject(TimerService);
  protected level = inject(LevelService);
  protected log = inject(LogWatcherService);
  protected cfg = inject(ConfigService);
  protected i18n = inject(I18n);
  protected rewards = inject(RewardsService);

  /** Ato exibido nas abas (segue o passo atual, mas o usuário pode espiar outros). */
  protected readonly viewAct = signal(1);
  protected readonly toast = signal('');

  protected readonly step = this.guide.current;
  protected readonly viewSteps = computed(() => this.guide.stepsOfAct(this.viewAct()));
  protected readonly isDraftAct = computed(() => this.data.guide()?.acts.find((a) => a.act === this.viewAct())?.draft ?? false);
  protected readonly acts = this.guide.acts;

  protected readonly actTimes = computed(() => {
    const r = this.timer.run();
    return Array.from({ length: TIMER_ACTS }, (_, i) => (r?.acts[i] ? formatSeconds(r.acts[i]) : '—'));
  });

  constructor() {
    effect(() => this.viewAct.set(this.guide.currentAct()));
  }

  protected areaName(id?: string): string {
    return this.data.areaName(id);
  }

  protected stepIcon(s: FlatStep | null): string {
    switch (s?.kind) {
      case 'boss':
        return 'skull';
      case 'travel':
        return 'route';
      case 'town':
        return 'house';
      case 'optional':
        return 'plus';
      default:
        return 'diamond';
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

  protected resetGuide(): void {
    if (confirm(this.i18n.t('campaign.resetConfirm'))) this.guide.reset();
  }

  protected resetTimer(): void {
    if (confirm(this.i18n.t('timer.resetConfirm'))) this.timer.reset();
  }

  protected async exportCsv(): Promise<void> {
    const file = await this.timer.exportCsv();
    this.flash(this.i18n.t('timer.saved', { file }));
  }

  protected openFolder(): void {
    void bridge.files.openExports();
  }

  private flash(msg: string): void {
    this.toast.set(msg);
    setTimeout(() => this.toast.set(''), 3500);
  }
}
