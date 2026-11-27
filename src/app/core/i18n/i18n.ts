import { Injectable, Pipe, PipeTransform, inject, signal } from '@angular/core';
import { PT_BR } from './pt-BR';

const DICTS: Record<string, Record<string, string>> = { 'pt-BR': PT_BR };

@Injectable({ providedIn: 'root' })
export class I18n {
  readonly lang = signal<'pt-BR'>('pt-BR');

  t(key: string, params?: Record<string, string | number>): string {
    const dict = DICTS[this.lang()] ?? PT_BR;
    let text = dict[key] ?? key;
    if (params) for (const [k, v] of Object.entries(params)) text = text.replaceAll(`{${k}}`, String(v));
    return text;
  }

  actLabel(act: number, short = false): string {
    if (act >= 5 && act <= 7) return this.t(short ? 'act.interludeShort' : 'act.interlude', { n: act - 4 });
    return this.t('act.short', { n: act });
  }
}

@Pipe({ name: 't', pure: false })
export class TPipe implements PipeTransform {
  private i18n = inject(I18n);
  transform(key: string, params?: Record<string, string | number>): string {
    return this.i18n.t(key, params);
  }
}
