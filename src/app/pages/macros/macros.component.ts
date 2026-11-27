import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ConfigService } from '../../core/config.service';
import { I18n, TPipe } from '../../core/i18n/i18n';
import type { ChatMacro } from '../../core/models';
import { IconComponent } from '../../shared/icon.component';

const MAX = 9;

/** Página Macros: edita a lista de comandos do menu de chat macros. */
@Component({
  selector: 'app-macros',
  imports: [TPipe, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './macros.component.html',
  styleUrl: './macros.component.scss',
})
export class MacrosComponent {
  protected cfg = inject(ConfigService);
  private i18n = inject(I18n);

  protected readonly items = computed(() => this.cfg.config().macros.items);
  protected readonly max = MAX;
  protected readonly keys = computed(() => {
    const hk = this.cfg.config().hotkeys;
    const none = this.i18n.t('settings.hk.none');
    return { h: hk.hideout || none, m: hk.macroMenu || none, any: !!(hk.hideout || hk.macroMenu) };
  });

  private save(items: ChatMacro[]): void {
    this.cfg.update((c) => ({ ...c, macros: { ...c.macros, items } }));
  }

  protected edit(i: number, field: 'label' | 'command', value: string): void {
    const items = this.items().map((m, k) => (k === i ? { ...m, [field]: value.slice(0, 256) } : m));
    this.save(items);
  }

  protected add(): void {
    if (this.items().length >= MAX) return;
    this.save([...this.items(), { id: crypto.randomUUID(), label: '', command: '/' }]);
  }

  protected remove(i: number): void {
    this.save(this.items().filter((_, k) => k !== i));
  }

  protected move(i: number, dir: -1 | 1): void {
    const items = [...this.items()];
    const j = i + dir;
    if (j < 0 || j >= items.length) return;
    [items[i], items[j]] = [items[j], items[i]];
    this.save(items);
  }
}
