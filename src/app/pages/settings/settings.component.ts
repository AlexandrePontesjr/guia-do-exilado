import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { bridge, type ObsStatus } from '../../core/bridge';
import { ConfigService } from '../../core/config.service';
import { I18n, TPipe } from '../../core/i18n/i18n';
import { LogWatcherService } from '../../core/log-watcher.service';
import { UpdateService } from '../../core/update.service';
import type { AppConfig } from '../../core/models';
import { IconComponent } from '../../shared/icon.component';

type HotkeyName = keyof AppConfig['hotkeys'];

@Component({
  selector: 'app-settings',
  imports: [TPipe, IconComponent, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.scss',
})
export class SettingsComponent {
  protected cfg = inject(ConfigService);
  protected log = inject(LogWatcherService);
  protected i18n = inject(I18n);
  protected updates = inject(UpdateService);

  protected readonly candidates = signal<{ file: string; mtime: number }[]>([]);
  protected readonly hotkeyNames: HotkeyName[] = ['omnikey', 'hideout', 'macroMenu', 'regexMenu', 'prev', 'next', 'pause', 'toggleHud'];
  protected readonly isElectron = bridge.isElectron;
  protected readonly gameNameModes = ['en', 'pt'] as const;

  protected readonly obsStatus = signal<ObsStatus | null>(null);
  protected readonly obsCopied = signal(false);

  constructor() {
    void bridge.log.candidates().then((c) => this.candidates.set(c));
    void this.refreshObs();
  }

  protected obs() {
    return this.c().obs ?? { enabled: false, port: 47631, key: '' };
  }

  /** Endereço da Fonte de Navegador do OBS (a chave fica só neste computador). */
  protected obsUrl(masked = false): string {
    const o = this.obs();
    return `http://127.0.0.1:${o.port}/?key=${masked ? '•'.repeat(12) : o.key}`;
  }

  protected newKey(): string {
    const b = new Uint8Array(16);
    crypto.getRandomValues(b);
    return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  }

  protected async obsToggle(ev: Event): Promise<void> {
    const enabled = (ev.target as HTMLInputElement).checked;
    const o = this.obs();
    this.cfg.patch('obs', { enabled, key: o.key || this.newKey() });
    await this.refreshObs();
  }

  protected async obsRegenerate(): Promise<void> {
    this.cfg.patch('obs', { key: this.newKey() });
    await this.refreshObs();
  }

  protected async obsCopy(): Promise<void> {
    await bridge.clipboard.write(this.obsUrl());
    this.obsCopied.set(true);
    setTimeout(() => this.obsCopied.set(false), 2000);
  }

  protected async refreshObs(): Promise<void> {
    await new Promise((r) => setTimeout(r, 300));
    this.obsStatus.set(await bridge.obs.status());
  }

  protected c() {
    return this.cfg.config();
  }

  protected setLogFile(file: string | null): void {
    this.cfg.patch('log', { file });
  }

  protected async pickLog(): Promise<void> {
    const f = await bridge.log.pick();
    if (f) this.setLogFile(f);
  }

  protected async restartLog(): Promise<void> {
    await bridge.log.restart();
    this.candidates.set(await bridge.log.candidates());
  }

  protected setCharacter(name: string): void {
    this.cfg.patch('log', { character: name.trim() });
  }

  protected bool(section: 'guide' | 'timer' | 'hud' | 'itemInfo' | 'updates' | 'window', key: string, ev: Event): void {
    const v = (ev.target as HTMLInputElement).checked;
    this.cfg.patch(section, { [key]: v } as never);
  }

  protected quick() {
    return this.c().regex.quick;
  }

  protected setQuick(values: Partial<AppConfig['regex']['quick']>): void {
    this.cfg.patch('regex', { quick: { ...this.quick(), ...values } });
  }

  protected quickBool(key: 'onlyFavorites' | 'closeAfter' | 'remember' | 'autoPaste', ev: Event): void {
    this.setQuick({ [key]: (ev.target as HTMLInputElement).checked });
  }

  protected channelLink(ev: Event): void {
    this.cfg.patch('ui', { channelLink: (ev.target as HTMLInputElement).checked });
  }

  protected setAfk(v: number): void {
    const n = Math.max(5, Math.min(600, Math.round(Number(v) || 10)));
    this.cfg.patch('timer', { afkSeconds: n });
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

  /** Converte a tecla pressionada em um "accelerator" do Electron. */
  protected captureHotkey(name: HotkeyName, ev: KeyboardEvent): void {
    ev.preventDefault();
    if (ev.key === 'Escape' || ev.key === 'Backspace' || ev.key === 'Delete') {
      this.cfg.patch('hotkeys', { [name]: '' } as never);
      return;
    }
    if (['Control', 'Shift', 'Alt', 'Meta'].includes(ev.key)) return;
    if (ev.key === 'CapsLock') {
      this.cfg.patch('hotkeys', { [name]: 'Capslock' } as never);
      return;
    }
    let key = ev.key.length === 1 ? ev.key.toUpperCase() : ev.key;
    if (/^Arrow/.test(key)) key = key.replace('Arrow', '');
    if (key === ' ') key = 'Space';
    const mods = [ev.ctrlKey && 'Ctrl', ev.altKey && 'Alt', ev.shiftKey && 'Shift'].filter(Boolean);
    const isF = /^F\d{1,2}$/.test(key);
    if (!mods.length && !isF && !/^(PageUp|PageDown|Home|End|Insert)$/.test(key)) return; // exige modificador para teclas comuns
    this.cfg.patch('hotkeys', { [name]: [...mods, key].join('+') } as never);
  }

  protected openUrl(url: string): void {
    void bridge.files.openExternal(url);
  }
}
