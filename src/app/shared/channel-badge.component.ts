import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ChannelService, TWITCH_URL, YOUTUBE_URL } from '../core/channel.service';
import { I18n, TPipe } from '../core/i18n/i18n';

/** Logos de marca (simple-icons, CC0). */
const TWITCH_PATH =
  'M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z';
const YOUTUBE_PATH =
  'M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z';

/**
 * Selo do canal no rodapé: ao vivo na Twitch (ponto pulsando, jogo da live) ou, quando offline,
 * o canal do YouTube com um atalho pequeno para a Twitch.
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
  protected readonly twitchPath = TWITCH_PATH;
  protected readonly youtubePath = YOUTUBE_PATH;
  protected readonly twitchUrl = TWITCH_URL;
  protected readonly youtubeUrl = YOUTUBE_URL;

  protected readonly tip = computed(() => {
    const s = this.ch.status();
    if (!s?.live) return '';
    const parts = [s.title, s.game, s.viewers ? this.i18n.t('channel.viewers', { n: s.viewers }) : ''].filter(Boolean);
    return parts.join(' · ');
  });
}
