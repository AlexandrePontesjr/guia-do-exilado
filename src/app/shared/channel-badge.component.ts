import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { ChannelService, DISCORD_URL, TWITCH_URL, YOUTUBE_URL } from '../core/channel.service';
import { DISCORD_PATH, TWITCH_PATH, YOUTUBE_PATH } from '../core/brand-paths';
import { I18n, TPipe } from '../core/i18n/i18n';

/**
 * Selo do canal no rodapé. Offline: Discord com frases que rolam para cima, à direita junto do YouTube e da Twitch,
 * que ficam como ícones. Ao vivo na Twitch: o Discord vira só o ícone e a Twitch mostra "Ao vivo · Vem assistir!".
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
  protected readonly phrases = ['channel.dc1', 'channel.dc2', 'channel.dc3', 'channel.dc4'];
  /** Frase mostrada agora e a anterior (a que sai rolando para cima). */
  protected readonly idx = signal(0);
  protected readonly prevIdx = computed(() => (this.idx() + this.phrases.length - 1) % this.phrases.length);
  protected readonly twitchPath = TWITCH_PATH;
  protected readonly youtubePath = YOUTUBE_PATH;
  protected readonly twitchUrl = TWITCH_URL;
  protected readonly youtubeUrl = YOUTUBE_URL;

  constructor() {
    // As frases só rolam com a live offline; ao vivo o temporizador nem existe.
    effect((onCleanup) => {
      if (this.ch.status()?.live) return;
      const id = setInterval(() => this.idx.update((i) => (i + 1) % this.phrases.length), 3600);
      onCleanup(() => clearInterval(id));
    });
  }

  protected readonly tip = computed(() => {
    const s = this.ch.status();
    if (!s?.live) return '';
    const parts = [s.title, s.game, s.viewers ? this.i18n.t('channel.viewers', { n: s.viewers }) : ''].filter(Boolean);
    return parts.join(' · ');
  });
}
