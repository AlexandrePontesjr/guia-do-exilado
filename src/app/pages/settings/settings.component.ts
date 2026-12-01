import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { bridge, type ObsStatus } from '../../core/bridge';
import { ConfigService } from '../../core/config.service';
import { I18n, TPipe } from '../../core/i18n/i18n';
import { LogWatcherService } from '../../core/log-watcher.service';
import { UpdateService } from '../../core/update.service';
import type { AppConfig } from '../../core/models';
import { IconComponent } from '../../shared/icon.component';
import { HotkeyFieldComponent, type HotkeyName } from '../../shared/hotkey-field.component';
import { SelectComponent, type SelectOption } from '../../shared/select.component';

type Section = 'appearance' | 'game' | 'hotkeys' | 'overlays' | 'price' | 'obs' | 'behavior' | 'version' | 'about';
const SECTION_KEY = 'gde.settings.section';

@Component({
  selector: 'app-settings',
  imports: [TPipe, IconComponent, FormsModule, HotkeyFieldComponent, SelectComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.scss',
})
export class SettingsComponent {
  protected cfg = inject(ConfigService);
  protected log = inject(LogWatcherService);
  protected i18n = inject(I18n);
  protected updates = inject(UpdateService);

  private router = inject(Router);

  protected readonly sections: { id: Section; icon: string }[] = [
    { id: 'appearance', icon: 'globe' },
    { id: 'game', icon: 'gamepad' },
    { id: 'hotkeys', icon: 'keyboard' },
    { id: 'overlays', icon: 'layers' },
    { id: 'price', icon: 'diamond' },
    { id: 'obs', icon: 'broadcast' },
    { id: 'behavior', icon: 'window' },
    { id: 'version', icon: 'download' },
    { id: 'about', icon: 'info' },
  ];
  protected readonly section = signal<Section>(this.savedSection());

  protected readonly hotkeyGroups: { id: string; keys: HotkeyName[] }[] = [
    { id: 'campaign', keys: ['next', 'prev', 'pause', 'toggleHud'] },
    { id: 'game', keys: ['omnikey', 'priceLocked', 'priceCheck', 'tradeSearch', 'regexMenu', 'macroMenu', 'hideout'] },
  ];

  protected readonly appScale = computed(() => this.cfg.config().ui.appScale ?? 1.1);

  protected readonly leagues = signal<{ id: string; text: string }[]>([]);
  protected readonly leaguesError = signal('');
  protected readonly listingModes = ['securable', 'available', 'online', 'any'] as const;

  protected readonly candidates = signal<{ file: string; mtime: number }[]>([]);

  protected readonly langOptions: SelectOption[] = [
    { value: 'pt-BR', label: 'Português (Brasil)' },
    { value: 'en', label: 'English' },
  ];
  protected readonly gameNameOptions = computed<SelectOption[]>(() => [
    { value: 'en', label: this.i18n.t('set.gameLang.en') },
    { value: 'pt', label: this.i18n.t('set.gameLang.pt') },
  ]);
  protected readonly leagueOptions = computed<SelectOption[]>(() => [
    { value: '', label: this.i18n.t('set.price.league.auto') },
    ...this.leagues().map((l) => ({ value: l.id, label: l.text })),
  ]);
  protected readonly listingOptions = computed<SelectOption[]>(() => this.listingModes.map((m) => ({ value: m, label: this.i18n.t('price.listing.' + m) })));
  protected readonly coreOptions: SelectOption[] = [
    { value: 'exalted', label: 'Exalted Orb' },
    { value: 'chaos', label: 'Chaos Orb' },
  ];
  protected readonly logFileOptions = computed<SelectOption[]>(() => {
    const cur = this.cfg.config().log.file;
    const list = this.candidates().map((c) => ({ value: c.file, label: this.shortPath(c.file) }));
    if (cur && !list.some((x) => x.value === cur)) list.push({ value: cur, label: this.shortPath(cur) });
    return list;
  });
  protected readonly isElectron = bridge.isElectron;
  protected readonly sources = [
    { id: 'exileui', name: 'Exile-UI', url: 'https://github.com/Lailloken/Exile-UI' },
    { id: 'pob', name: 'Path of Building', url: 'https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2' },
    { id: 'poe2db', name: 'PoE2DB', url: 'https://poe2db.tw/' },
    { id: 'ee2', name: 'Exiled Exchange 2', url: 'https://github.com/kvan7/Exiled-Exchange-2' },
    { id: 'ninja', name: 'poe.ninja', url: 'https://poe.ninja/' },
  ];

  protected readonly obsStatus = signal<ObsStatus | null>(null);
  protected readonly obsCopied = signal(false);

  constructor() {
    void bridge.log.candidates().then((c) => this.candidates.set(c));
    void this.refreshObs();
    void this.loadLeagues();
    // O botão vermelho (!) do topo abre direto os atalhos, mesmo com as Configurações já abertas.
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed()).subscribe(() => {
      if (/[?&]s=hotkeys/.test(location.hash)) this.section.set('hotkeys');
    });
  }

  /** Ligas do site de trade (para escolher em Preço). */
  protected async loadLeagues(): Promise<void> {
    const r = await bridge.price.leagues();
    if (r.ok) {
      this.leagues.set(r.data.list);
      this.leaguesError.set('');
    } else this.leaguesError.set(r.error);
  }

  protected patchPrice(values: Partial<AppConfig['price']>): void {
    this.cfg.patch('price', values);
  }

  protected obs() {
    return this.c().obs ?? { enabled: false, port: 47631, key: '' };
  }

  /** Endereço da Fonte de Navegador do OBS (a chave fica só neste computador). */
  protected obsUrl(masked = false, only = ''): string {
    const o = this.obs();
    return `http://127.0.0.1:${o.port}/?key=${masked ? '•'.repeat(12) : o.key}${only ? '&only=' + only : ''}`;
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

  protected async obsCopy(only = ''): Promise<void> {
    await bridge.clipboard.write(this.obsUrl(false, only));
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

  protected setGameTitle(text: string): void {
    this.cfg.patch('window', { gameTitle: text.trim() });
  }

  /** Atalhos que o Windows recusou (outro programa usa a combinação). */
  protected readonly conflicts = computed(() => this.log.env().hotkeyConflicts ?? []);

  protected patchBool(section: 'updates' | 'window' | 'hud' | 'itemInfo' | 'mapInfo' | 'price', key: string, ev: Event): void {
    this.cfg.patch(section, { [key]: (ev.target as HTMLInputElement).checked } as never);
  }

  /** Detectar sozinho (file = null) ou fixar o arquivo em uso / escolher um. */
  protected async autoLog(ev: Event): Promise<void> {
    if ((ev.target as HTMLInputElement).checked) return this.setLogFile(null);
    const file = this.log.file() ?? this.candidates()[0]?.file ?? null;
    if (file) this.setLogFile(file);
    else {
      (ev.target as HTMLInputElement).checked = true;
      await this.pickLog();
    }
  }

  /** Mostra só o fim do caminho (sem a pasta do usuário). */
  protected shortPath(file: string | null | undefined): string {
    if (!file) return '';
    const parts = file.split(/[\\/]/);
    return parts.length > 3 ? '…\\' + parts.slice(-3).join('\\') : file;
  }

  protected setHudScale(v: number | string): void {
    this.cfg.patch('hud', { scale: Math.max(0.6, Math.min(1.6, Number(v) || 1)) });
  }

  protected go(id: Section): void {
    this.section.set(id);
    try {
      localStorage.setItem(SECTION_KEY, id);
    } catch {
      /* sem armazenamento: só não lembra a seção */
    }
  }

  private savedSection(): Section {
    try {
      const v = (/[?&]s=([a-z]+)/.exec(location.hash)?.[1] ?? localStorage.getItem(SECTION_KEY)) as Section | null;
      if (v && ['appearance', 'game', 'hotkeys', 'overlays', 'price', 'obs', 'behavior', 'version', 'about'].includes(v)) return v;
    } catch {
      /* ignora */
    }
    return 'appearance';
  }

  /** Abre outra aba (ex.: Campanha › Ajustes). */
  protected open(path: string, tab?: string): void {
    void this.router.navigateByUrl(tab ? `${path}?tab=${tab}` : path);
  }

  protected openUrl(url: string): void {
    void bridge.files.openExternal(url);
  }
}
