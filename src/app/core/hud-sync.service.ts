import { Injectable, Injector, effect, inject } from '@angular/core';
import { bridge } from './bridge';
import { ConfigService } from './config.service';
import { DataService } from './data.service';
import { GuideEngine } from './guide-engine.service';
import { I18n } from './i18n/i18n';
import { LevelService } from './level.service';
import { LogWatcherService } from './log-watcher.service';
import { TimerService } from './timer.service';
import { ToolsService } from './tools.service';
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
  private tools = inject(ToolsService);
  private level = inject(LevelService);
  private data = inject(DataService);
  private cfg = inject(ConfigService);
  private i18n = inject(I18n);
  private rewards = inject(RewardsService);
  private log = inject(LogWatcherService);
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
      else if (cmd.type === 'close') this.cfg.patch('hud', { enabled: false });
    });
  }

  snapshot(): HudSnapshot {
    const step = this.guide.current();
    const reason = this.timer.pauseReason();
    const cfg = this.cfg.config();
    // Entrou na área de um opcional do passo (ex.: Mud Burrow): ele vira o objetivo até sair de lá.
    const here = this.log.areaId();
    const focus = cfg.guide.showOptionals && here ? (step?.optionals ?? []).find((o) => typeof o !== 'string' && o.area === here) : undefined;
    const focusInfo = focus ? this.rewards.optional(focus) : null;
    const town = !!step && (step.kind === 'town' || /town/i.test(step.area ?? '')) && !focus;
    const favs = cfg.regex.saved.filter((x) => x.fav && x.variants.length).length;
    return {
      actLabel: step ? this.i18n.actLabel(step.act) : '',
      areaName: focus && here ? this.data.areaName(here) : step ? this.data.areaName(step.area) : this.i18n.t('hud.waiting'),
      stepTitle: focusInfo ? focusInfo.text : step ? this.data.localize(step.title) : '',
      stepKind: focus ? 'optional' : (step?.kind ?? 'quest'),
      stepNotes: focus ? [] : (step?.notes ?? []),
      optionals: focus || !cfg.guide.showOptionals ? [] : (step?.optionals ?? []).map((o) => this.rewards.optional(o)),
      rewards: focusInfo
        ? focusInfo.reward.length
          ? [{ items: focusInfo.reward }]
          : []
        : (step?.rewards ?? []).map((r) => this.rewards.forReward(r)).filter((r) => r.items.length),
      destination: !focus && step?.target ? this.data.areaName(step.target) : '',
      optionalFocus: !!focus,
      vendorTip: town && favs ? { count: favs, key: cfg.hotkeys.regexMenu || '' } : undefined,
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
      alarms: this.tools.hudAlarms(),
      opacity: cfg.hud.opacity,
    };
  }
}
