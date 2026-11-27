import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { bridge } from '../../core/bridge';
import { ConfigService } from '../../core/config.service';
import { REGEX_LIBRARY } from '../../core/regex-library';
import { DataService } from '../../core/data.service';
import { GuideEngine } from '../../core/guide-engine.service';
import { I18n, TPipe } from '../../core/i18n/i18n';
import { LevelService } from '../../core/level.service';
import { LogWatcherService } from '../../core/log-watcher.service';
import type { FlatStep } from '../../core/models';
import { RewardsService } from '../../core/rewards.service';
import { GuideTextComponent, RewardLineComponent } from '../../shared/guide-text.component';
import { IconComponent } from '../../shared/icon.component';
import { SceneComponent } from '../../shared/scene.component';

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
  protected level = inject(LevelService);
  protected log = inject(LogWatcherService);
  protected cfg = inject(ConfigService);
  protected i18n = inject(I18n);
  protected rewards = inject(RewardsService);

  /** Ato exibido nas abas (segue o passo atual, mas o usuário pode espiar outros). */
  protected readonly viewAct = signal(1);

  protected readonly step = this.guide.current;
  protected readonly viewSteps = computed(() => this.guide.stepsOfAct(this.viewAct()));
  protected readonly isDraftAct = computed(() => this.data.guide()?.acts.find((a) => a.act === this.viewAct())?.draft ?? false);
  protected readonly acts = this.guide.acts;

  /** Barra de progresso do ato exibido: um traço por passo, losango nos chefes. */
  protected readonly actProgress = computed(() => {
    const steps = this.viewSteps();
    const all = this.guide.steps();
    const cur = this.guide.index();
    const n = Math.max(1, steps.length - 1);
    const ticks = steps.map((st, i) => ({
      pos: (i / n) * 100,
      boss: st.kind === 'boss',
      done: all.findIndex((x) => x.id === st.id) <= cur,
    }));
    const doneCount = ticks.filter((t) => t.done).length;
    return { ticks, pct: doneCount ? ((doneCount - 1) / n) * 100 : 0 };
  });

  constructor() {
    effect(() => this.viewAct.set(this.guide.currentAct()));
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

  /** Passo na cidade (onde há vendedor). */
  protected isTown(s: FlatStep): boolean {
    return s.kind === 'town' || /town/i.test(s.area ?? '');
  }

  /** Buscas para o vendedor: as favoritas de "Minhas Regex" ou, sem favoritas, três essenciais. */
  protected readonly vendorPicks = computed(() => {
    const favs = this.cfg
      .config()
      .regex.saved.filter((x) => x.fav && x.variants.length)
      .slice(0, 5)
      .map((x) => ({ id: x.id, name: x.name, text: x.variants[0] }));
    if (favs.length) return favs;
    const pt = this.i18n.lang() !== 'en';
    return REGEX_LIBRARY.filter((e) => ['lib-ms', 'lib-res', 'lib-life'].includes(e.id)).map((e) => ({ id: e.id, name: (pt ? e.pt : e.en).name, text: e.text }));
  });

  protected readonly copied = signal(false);
  protected async copyRegex(text: string): Promise<void> {
    await bridge.clipboard.write(text);
    this.copied.set(true);
    setTimeout(() => this.copied.set(false), 2000);
  }

  protected resetGuide(): void {
    if (confirm(this.i18n.t('campaign.resetConfirm'))) this.guide.reset();
  }
}
