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
    // icons.json = poe.ninja; icons-extra.json = o que o poe.ninja não lista (runas, ídolos, essências Lesser, alloys; do PoE2DB).
    const names = (file: string): Promise<Record<string, string>> =>
      fetch('data/' + file)
        .then((r) => r.json())
        .then((j: { names?: Record<string, string> }) => j.names ?? (j as Record<string, string>))
        .catch(() => ({}));
    this.started ??= Promise.all([names('icons.json'), names('icons-extra.json')]).then(([a, b]) => this.map.set({ ...b, ...a }));
    return this.started;
  }

  /** Caminho local do ícone pelo nome em inglês, ou '' se o app ainda não tem esse (aí use o endereço da internet). */
  get(name: string): string {
    return this.map()[name.toLowerCase()] ?? '';
  }
}
