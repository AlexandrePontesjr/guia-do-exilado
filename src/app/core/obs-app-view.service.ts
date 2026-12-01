import { Injectable } from '@angular/core';
import { bridge } from './bridge';

/**
 * Mostra o app aberto no OBS sem imagens: enquanto o OBS está conectado e o app está aberto por cima do jogo,
 * grava a própria página (DOM + estilos + mudanças, via rrweb) e manda os eventos; a página do OBS reproduz ao vivo.
 * Só liga sob demanda (o processo principal avisa) e mascara campos de texto.
 */
@Injectable({ providedIn: 'root' })
export class ObsAppViewService {
  private stop: (() => void) | undefined;
  /** Intenção atual do OBS (ligar/desligar): vale mesmo que chegue durante o carregamento do rrweb. */
  private wanted = false;
  private rr: typeof import('rrweb') | null = null;

  start(): void {
    bridge.obs.onAppView((on) => {
      this.wanted = on;
      void (on ? this.begin() : this.end());
    });
    bridge.obs.onAppSnapshot(() => this.rr?.record.takeFullSnapshot(true));
  }

  private async begin(): Promise<void> {
    if (this.stop) return;
    this.rr ??= await import('rrweb');
    if (this.stop || !this.wanted) return;
    this.stop = this.rr.record({
      emit: (event) => bridge.obs.appEvent({ base: document.baseURI, event }),
      // O app principal tem campos sensíveis (Configurações); a checagem de preço só tem filtros de busca.
      maskAllInputs: !/^#\/price/.test(location.hash),
      recordCanvas: false,
      collectFonts: false,
      sampling: { mousemove: false, mouseInteraction: false, scroll: 80, input: 'last' },
    });
  }

  private end(): void {
    this.stop?.();
    this.stop = undefined;
  }
}
