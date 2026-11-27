import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { bridge } from '../core/bridge';
import { HudSyncService } from '../core/hud-sync.service';
import { I18n, TPipe } from '../core/i18n/i18n';
import { LevelService } from '../core/level.service';
import { LogWatcherService } from '../core/log-watcher.service';
import { TimerService } from '../core/timer.service';
import { UpdateService } from '../core/update.service';
import { IconComponent } from '../shared/icon.component';
import { EmblemComponent } from '../shared/emblem.component';
import { ChannelBadgeComponent } from '../shared/channel-badge.component';

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, TPipe, IconComponent, EmblemComponent, ChannelBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
})
export class ShellComponent {
  protected log = inject(LogWatcherService);
  protected timer = inject(TimerService);
  protected level = inject(LevelService);
  protected updates = inject(UpdateService);
  protected i18n = inject(I18n);
  private router = inject(Router);

  protected readonly nav = [
    { path: '/campanha', icon: 'map', label: 'nav.campaign' },
    { path: '/atos', icon: 'timer', label: 'nav.acts' },
    { path: '/regex', icon: 'search', label: 'nav.regex' },
    { path: '/mapas', icon: 'compass', label: 'nav.maps' },
    { path: '/profit', icon: 'spark', label: 'nav.profit' },
    { path: '/craft', icon: 'sliders', label: 'nav.craft' },
    { path: '/macros-chat', icon: 'chat', label: 'nav.macros' },
    { path: '/configuracoes', icon: 'gear', label: 'nav.settings' },
  ];

  constructor() {
    inject(HudSyncService).init(() => void this.router.navigateByUrl('/campanha'));
  }

  protected openRelease(url?: string): void {
    if (url) void bridge.files.openExternal(url);
  }

  protected timerReason(): string {
    const r = this.timer.pauseReason();
    return r ? this.i18n.t('timer.reason.' + r) : '';
  }
}
