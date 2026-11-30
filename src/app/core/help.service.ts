import { Injectable, signal } from '@angular/core';

/** Abre e fecha a Central de ajuda (atalhos, suporte e versão). */
@Injectable({ providedIn: 'root' })
export class HelpService {
  readonly open = signal(false);

  toggle(): void {
    this.open.update((v) => !v);
  }

  close(): void {
    this.open.set(false);
  }
}
