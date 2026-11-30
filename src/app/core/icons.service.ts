import { Injectable, signal } from '@angular/core';

/**
 * Ícones do jogo guardados dentro do app (public/icons, gerados por `npm run icons`): moedas, essências, presságios, runas,
 * ossos, fluxes etc. Procure aqui antes de pedir uma imagem à internet: aparece na hora e funciona sem rede.
 * O mapa (nome em inglês, minúsculo → arquivo) está em public/data/icons.json.
 */
@Injectable({ providedIn: 'root' })
export class IconsService {
  private readonly map = signal<Record<string, string>>({});
  private started: Promise<void> | null = null;

  /** Carrega o mapa uma vez (rápido: um JSON pequeno). */
  load(): Promise<void> {
    this.started ??= fetch('data/icons.json')
      .then((r) => r.json())
      .then((j: { names?: Record<string, string> }) => this.map.set(j.names ?? {}))
      .catch(() => undefined);
    return this.started;
  }

  /** Caminho local do ícone pelo nome em inglês, ou '' se o app ainda não tem esse (aí use o endereço da internet). */
  get(name: string): string {
    return this.map()[name.toLowerCase()] ?? '';
  }
}
