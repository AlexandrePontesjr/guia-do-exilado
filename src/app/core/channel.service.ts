import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { bridge, type ChannelStatus } from './bridge';
import { ConfigService } from './config.service';

/** Canais públicos do autor (Zahduk). */
export const TWITCH_URL = 'https://www.twitch.tv/zahduk';
export const YOUTUBE_URL = 'https://www.youtube.com/@zahduk';

/** Estado da live para o selo do rodapé; o processo principal só lê um JSON público do GitHub. */
@Injectable({ providedIn: 'root' })
export class ChannelService {
  private cfg = inject(ConfigService);
  readonly status = signal<ChannelStatus | null>(null);
  readonly enabled = computed(() => this.cfg.config().ui.channelLink !== false);

  constructor() {
    void bridge.channel.get().then((s) => s && this.status.set(s));
    bridge.channel.onStatus((s) => this.status.set(s));
    // Ligou a opção em Configurações: confere na hora.
    effect(() => {
      if (this.enabled()) void bridge.channel.refresh().then((s) => s && this.status.set(s));
    });
  }

  open(url: string): void {
    void bridge.files.openExternal(url);
  }
}
