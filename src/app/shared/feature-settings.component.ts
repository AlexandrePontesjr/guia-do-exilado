import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { bridge } from '../core/bridge';
import { ConfigService } from '../core/config.service';
import { TPipe } from '../core/i18n/i18n';
import { LogWatcherService } from '../core/log-watcher.service';
import type { AppConfig } from '../core/models';
import { HotkeyFieldComponent } from './hotkey-field.component';

/** Estilo comum dos painéis de ajustes de cada aba (os ajustes gerais ficam em Configurações). */
const PANEL_STYLES = `
  :host { display: block; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(360px, 1fr)); gap: 16px; }
  .sec { padding: 18px 22px; display: flex; flex-direction: column; gap: 12px; border: 1px solid var(--line); border-radius: 14px; background: #110e0b; }
  h3 { margin: 0; font-family: var(--font-title); font-size: 0.95rem; letter-spacing: 0.14em; text-transform: uppercase; color: var(--copper-2); }
  h3.mt { margin-top: 10px; }
  .inline { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
  .inline > span:first-child { flex: 1; min-width: 160px; color: var(--text-2); }
  .hint { margin: 0; font-size: 0.98rem; color: var(--muted); }
  .hint.warn { color: var(--edge); }
  .num { width: 90px; text-align: right; }
  input[type='range'] { flex: 1; min-width: 140px; }
  .muted { color: var(--muted); }
`;

/** Ajustes da Campanha: guia, cronômetro, HUD e atalhos de navegação. */
@Component({
  selector: 'app-campaign-settings',
  imports: [TPipe, FormsModule, HotkeyFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: PANEL_STYLES,
  template: `
    <div class="grid">
      <section class="sec">
        <h3>{{ 'settings.guide' | t }}</h3>
        <label class="switch"><input type="checkbox" [checked]="c().guide.leagueStart" (change)="bool('guide', 'leagueStart', $event)" /> {{ 'settings.leagueStart' | t }}</label>
        <label class="switch"><input type="checkbox" [checked]="c().guide.showOptionals" (change)="bool('guide', 'showOptionals', $event)" /> {{ 'settings.showOptionals' | t }}</label>
        <label class="switch"><input type="checkbox" [checked]="c().guide.autoAdvance" (change)="bool('guide', 'autoAdvance', $event)" /> {{ 'settings.autoAdvance' | t }}</label>

        <h3 class="mt">{{ 'settings.timer' | t }}</h3>
        <label class="switch"><input type="checkbox" [checked]="c().timer.enabled" (change)="bool('timer', 'enabled', $event)" /> {{ 'settings.timerEnabled' | t }}</label>
        <label class="switch"><input type="checkbox" [checked]="c().timer.autoStart" (change)="bool('timer', 'autoStart', $event)" /> {{ 'settings.autoStart' | t }}</label>
        <label class="switch"><input type="checkbox" [checked]="c().timer.pauseOnFocusLoss" (change)="bool('timer', 'pauseOnFocusLoss', $event)" /> {{ 'settings.pauseFocus' | t }}</label>
        @if (isElectron && !log.env().focusDetection) {
          <p class="hint warn">{{ 'settings.focusUnavailable' | t }}</p>
        }
        <label class="switch"><input type="checkbox" [checked]="c().timer.pauseAfk" (change)="bool('timer', 'pauseAfk', $event)" /> {{ 'settings.pauseAfk' | t }}</label>
        <div class="inline">
          <span>{{ 'settings.afkSeconds' | t }}</span>
          <input type="number" min="5" max="600" class="num" [ngModel]="c().timer.afkSeconds" (change)="setAfk($any($event.target).value)" />
        </div>
        <label class="switch"><input type="checkbox" [checked]="c().timer.pauseInHideout" (change)="bool('timer', 'pauseInHideout', $event)" /> {{ 'settings.pauseHideout' | t }}</label>
      </section>

      <section class="sec">
        <h3>{{ 'settings.hud' | t }}</h3>
        <label class="switch"><input type="checkbox" [checked]="c().hud.enabled" (change)="bool('hud', 'enabled', $event)" /> {{ 'settings.hudEnabled' | t }}</label>
        <p class="hint">{{ 'settings.hudHint' | t }}</p>
        <label class="switch"><input type="checkbox" [checked]="c().hud.onlyWithGame" (change)="bool('hud', 'onlyWithGame', $event)" /> {{ 'settings.hudOnlyGame' | t }}</label>
        <label class="switch"><input type="checkbox" [checked]="c().hud.hideOutsideCampaign" (change)="bool('hud', 'hideOutsideCampaign', $event)" /> {{ 'settings.hudCampaignOnly' | t }}</label>
        <label class="switch"><input type="checkbox" [checked]="c().hud.showTimers" (change)="bool('hud', 'showTimers', $event)" /> {{ 'settings.hudTimers' | t }}</label>
        <div class="inline">
          <span>{{ 'settings.hudOpacity' | t }}</span>
          <input type="range" min="0.4" max="1" step="0.02" [value]="c().hud.opacity" (input)="setOpacity($any($event.target).value)" />
          <span class="muted">{{ (c().hud.opacity * 100).toFixed(0) }}%</span>
        </div>
        <div class="inline">
          <span>{{ 'settings.hudScale' | t }}</span>
          <input type="range" min="0.6" max="1.6" step="0.05" [value]="c().hud.scale" (change)="setScale($any($event.target).value)" />
          <span class="muted">{{ (c().hud.scale * 100).toFixed(0) }}%</span>
        </div>
        <p class="hint">{{ 'settings.hudScaleHint' | t }}</p>
        <button class="btn small" (click)="resetHud()">{{ 'settings.hudReset' | t }}</button>
      </section>

      <section class="sec">
        <h3>{{ 'settings.hotkeys' | t }}</h3>
        <p class="hint">{{ 'settings.hotkeysCampaignHint' | t }}</p>
        @for (h of keys; track h) {
          <div class="inline">
            <span>{{ 'settings.hk.' + h | t }}</span>
            <app-hotkey-field [name]="h" />
          </div>
        }
      </section>
    </div>
  `,
})
export class CampaignSettingsComponent {
  protected cfg = inject(ConfigService);
  protected log = inject(LogWatcherService);
  protected readonly isElectron = bridge.isElectron;
  protected readonly keys = ['prev', 'next', 'pause', 'toggleHud'] as const;

  protected c() {
    return this.cfg.config();
  }

  protected bool(section: 'guide' | 'timer' | 'hud', key: string, ev: Event): void {
    this.cfg.patch(section, { [key]: (ev.target as HTMLInputElement).checked } as never);
  }

  protected setAfk(v: number): void {
    this.cfg.patch('timer', { afkSeconds: Math.max(5, Math.min(600, Math.round(Number(v) || 10))) });
  }

  protected setScale(v: number): void {
    this.cfg.patch('hud', { scale: Math.max(0.6, Math.min(1.6, Number(v) || 1)) });
  }

  protected setOpacity(v: number): void {
    this.cfg.patch('hud', { opacity: Math.max(0.4, Math.min(1, Number(v))) });
  }

  protected resetHud(): void {
    bridge.hud.resetPosition();
  }
}

/** Ajustes da aba Regex: tecla do menu rápido e comportamento ao escolher uma busca. */
@Component({
  selector: 'app-regex-settings',
  imports: [TPipe, HotkeyFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: PANEL_STYLES,
  template: `
    <div class="grid">
      <section class="sec">
        <h3>{{ 'settings.quick' | t }}</h3>
        <p class="hint">{{ 'settings.quickHint' | t }}</p>
        <div class="inline">
          <span>{{ 'settings.hk.regexMenu' | t }}</span>
          <app-hotkey-field name="regexMenu" />
        </div>
        <label class="switch"><input type="checkbox" [checked]="q().onlyFavorites" (change)="bool('onlyFavorites', $event)" /> {{ 'settings.quickFavs' | t }}</label>
        <label class="switch"><input type="checkbox" [checked]="q().closeAfter" (change)="bool('closeAfter', $event)" /> {{ 'settings.quickClose' | t }}</label>
        <label class="switch"><input type="checkbox" [checked]="q().remember" (change)="bool('remember', $event)" /> {{ 'settings.quickRemember' | t }}</label>
        <label class="switch"><input type="checkbox" [checked]="q().autoPaste" (change)="bool('autoPaste', $event)" /> {{ 'settings.quickPaste' | t }}</label>
        <p class="hint">{{ 'settings.quickPasteHint' | t }}</p>
      </section>
    </div>
  `,
})
export class RegexSettingsComponent {
  private cfg = inject(ConfigService);

  protected q() {
    return this.cfg.config().regex.quick;
  }

  protected bool(key: 'onlyFavorites' | 'closeAfter' | 'remember' | 'autoPaste', ev: Event): void {
    const quick: AppConfig['regex']['quick'] = { ...this.q(), [key]: (ev.target as HTMLInputElement).checked };
    this.cfg.patch('regex', { quick });
  }
}

/** Ajustes do Item info e do Map-info: popup ao copiar um item e a omnikey. */
@Component({
  selector: 'app-item-settings',
  imports: [TPipe, HotkeyFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: PANEL_STYLES,
  template: `
    <section class="sec">
      <h3>{{ 'settings.itemInfo' | t }}</h3>
      <label class="switch"><input type="checkbox" [checked]="c().itemInfo.enabled" (change)="bool('enabled', $event)" /> {{ 'settings.itemInfoEnabled' | t }}</label>
      <p class="hint">{{ 'settings.itemInfoHint' | t }}</p>
      <label class="switch"><input type="checkbox" [checked]="c().itemInfo.omnikey" (change)="bool('omnikey', $event)" /> {{ 'settings.omnikeyEnabled' | t }}</label>
      <div class="inline" [style.opacity]="c().itemInfo.omnikey ? 1 : 0.5">
        <span>{{ 'settings.hk.omnikey' | t }}</span>
        <app-hotkey-field name="omnikey" />
      </div>
      <p class="hint warn">{{ 'settings.omnikeyWarn' | t }}</p>
    </section>
  `,
})
export class ItemSettingsComponent {
  private cfg = inject(ConfigService);

  protected c() {
    return this.cfg.config();
  }

  protected bool(key: 'enabled' | 'omnikey', ev: Event): void {
    this.cfg.patch('itemInfo', { [key]: (ev.target as HTMLInputElement).checked });
  }
}
