import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { bridge, type ObsStatus } from '../../core/bridge';
import { ConfigService } from '../../core/config.service';
import { I18n, TPipe } from '../../core/i18n/i18n';
import { LogWatcherService } from '../../core/log-watcher.service';
import { UpdateService } from '../../core/update.service';
import type { AppConfig } from '../../core/models';
import { IconComponent } from '../../shared/icon.component';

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
  protected readonly isElectron = bridge.isElectron;
  protected readonly sources = [
    { id: 'exileui', name: 'Exile-UI', url: 'https://github.com/Lailloken/Exile-UI' },
    { id: 'pob', name: 'Path of Building', url: 'https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2' },
    { id: 'poe2db', name: 'PoE2DB', url: 'https://poe2db.tw/' },
    { id: 'ninja', name: 'poe.ninja', url: 'https://poe.ninja/' },
  ];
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

  protected bool(section: 'updates' | 'window', key: string, ev: Event): void {
    const v = (ev.target as HTMLInputElement).checked;
    this.cfg.patch(section, { [key]: v } as never);
  }

        protected channelLink(ev: Event): void {
    this.cfg.patch('ui', { channelLink: (ev.target as HTMLInputElement).checked });
  }

          /** Converte a tecla pressionada em um "accelerator" do Electron. */
    protected openUrl(url: string): void {
    void bridge.files.openExternal(url);
  }
}
