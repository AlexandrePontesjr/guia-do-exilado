import { Injectable, Pipe, PipeTransform, computed, inject } from '@angular/core';
import { ConfigService } from '../config.service';
import type { UiLang } from '../models';
import { EN } from './en';
import { PT_BR } from './pt-BR';

const DICTS: Record<UiLang, Record<string, string>> = { 'pt-BR': PT_BR, en: EN };

@Injectable({ providedIn: 'root' })
export class I18n {
  private cfg = inject(ConfigService);
  /** Idioma da interface (Configurações → Idioma). */
  readonly lang = computed<UiLang>(() => this.cfg.config().ui?.lang ?? 'pt-BR');

  /** Etiqueta de região para datas e números ('en-US' ou 'pt-BR'). */
  readonly locale = computed(() => (this.lang() === 'en' ? 'en-US' : 'pt-BR'));

  t(key: string, params?: Record<string, string | number>): string {
    const dict = DICTS[this.lang()] ?? PT_BR;
    let text = dict[key] ?? PT_BR[key] ?? key;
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
