import { ChangeDetectionStrategy, Component, HostListener, computed, inject, signal } from '@angular/core';
import { ChannelService, DISCORD_URL, SUPPORT_URL, TWITCH_URL, YOUTUBE_URL } from '../core/channel.service';
import { DISCORD_PATH, TWITCH_PATH, YOUTUBE_PATH } from '../core/brand-paths';
import { I18n, TPipe } from '../core/i18n/i18n';

/**
 * Selo do canal no rodapé: Apoiar (xícara + texto; só o ícone com a live no ar), Discord, YouTube e Twitch como ícones.
 * Ao vivo na Twitch, ela mostra "Ao vivo · Vem assistir!". "Apoiar" abre uma tela de doação opcional.
 */
@Component({
  selector: 'app-channel-badge',
  imports: [TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './channel-badge.component.html',
  styleUrl: './channel-badge.component.scss',
})
export class ChannelBadgeComponent {
  protected ch = inject(ChannelService);
  private i18n = inject(I18n);
  protected readonly discordPath = DISCORD_PATH;
  protected readonly discordUrl = DISCORD_URL;
  protected readonly supportOpen = signal(false);
  protected readonly twitchPath = TWITCH_PATH;
  protected readonly youtubePath = YOUTUBE_PATH;
  protected readonly twitchUrl = TWITCH_URL;
  protected readonly youtubeUrl = YOUTUBE_URL;

  protected donate(): void {
    this.ch.open(SUPPORT_URL);
  }

  @HostListener('window:keydown.escape')
  protected closeSupport(): void {
    this.supportOpen.set(false);
  }

  protected readonly tip = computed(() => {
    const s = this.ch.status();
    if (!s?.live) return '';
    const parts = [s.title, s.game, s.viewers ? this.i18n.t('channel.viewers', { n: s.viewers }) : ''].filter(Boolean);
    return parts.join(' · ');
  });
}
