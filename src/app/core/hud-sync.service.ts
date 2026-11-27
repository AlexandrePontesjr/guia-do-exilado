import { Injectable, Injector, effect, inject } from '@angular/core';
import { bridge } from './bridge';
import { ConfigService } from './config.service';
import { DataService } from './data.service';
import { GuideEngine } from './guide-engine.service';
import { I18n } from './i18n/i18n';
import { LevelService } from './level.service';
import { TimerService } from './timer.service';
import { RewardsService } from './rewards.service';
import type { HudSnapshot } from './models';

/**
 * A janela principal é a dona do estado; esta classe publica um "snapshot"
 * para o HUD e executa os comandos vindos dele (anterior, próxima, ver rota).
 */
@Injectable({ providedIn: 'root' })
export class HudSyncService {
  private guide = inject(GuideEngine);
  private timer = inject(TimerService);
  private level = inject(LevelService);
  private data = inject(DataService);
  private cfg = inject(ConfigService);
  private i18n = inject(I18n);
  private rewards = inject(RewardsService);
  private injector = inject(Injector);

  private routeHandler: (() => void) | null = null;

  init(onOpenRoute: () => void): void {
    this.routeHandler = onOpenRoute;
    effect(() => bridge.hud.sendState(this.snapshot()), { injector: this.injector });
    bridge.hud.onRequestState(() => bridge.hud.sendState(this.snapshot()));
    bridge.hud.onCommand((cmd) => {
      if (cmd.type === 'next') this.guide.next();
      else if (cmd.type === 'prev') this.guide.prev();
      else if (cmd.type === 'pause') this.timer.togglePause();
      else if (cmd.type === 'openRoute') this.routeHandler?.();
    });
  }

  snapshot(): HudSnapshot {
    const step = this.guide.current();
    const reason = this.timer.pauseReason();
    const cfg = this.cfg.config();
    return {
      actLabel: step ? this.i18n.actLabel(step.act) : '',
      areaName: step ? this.data.areaName(step.area) : this.i18n.t('hud.waiting'),
      stepTitle: step ? this.data.localize(step.title) : '',
      stepKind: step?.kind ?? 'quest',
      stepNotes: step?.notes ?? [],
      optionals: cfg.guide.showOptionals ? (step?.optionals ?? []).map((o) => this.rewards.optional(o)) : [],
      rewards: (step?.rewards ?? []).map((r) => this.rewards.forReward(r)),
      destination: step?.target ? this.data.areaName(step.target) : '',
      progress: this.i18n.t('campaign.step', { n: this.guide.index() + 1, total: this.guide.steps().length }),
      hasPrev: this.guide.hasPrev(),
      hasNext: this.guide.hasNext(),
      timer: {
        enabled: cfg.timer.enabled && cfg.hud.showTimers,
        total: this.timer.totalLabel(),
        act: this.timer.actLabel(),
        state: this.timer.status(),
        reason: reason ? this.i18n.t('timer.reason.' + reason) : '',
      },
      level: {
        char: this.level.charLevel(),
        area: this.level.areaLevel(),
        diff: this.level.diffLabel(),
        state: this.level.state(),
        recommended: this.level.recommended(),
      },
      opacity: cfg.hud.opacity,
    };
  }
}
