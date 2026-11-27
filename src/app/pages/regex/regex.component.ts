import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { bridge } from '../../core/bridge';
import { ConfigService } from '../../core/config.service';
import { DataService } from '../../core/data.service';
import { I18n, TPipe } from '../../core/i18n/i18n';
import { SEARCH_LIMIT, buildGemSearches } from '../../core/regex';
import type { GemInfo, SavedString } from '../../core/models';
import { IconComponent } from '../../shared/icon.component';

type Tab = 'gems' | 'saved';

/**
 * Módulo Regex: gera buscas e só as copia para a área de transferência.
 * O jogador cola no jogo (Ctrl+F, Ctrl+V) — nenhuma tecla é enviada ao jogo.
 */
@Component({
  selector: 'app-regex',
  imports: [TPipe, IconComponent, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './regex.component.html',
  styleUrl: './regex.component.scss',
})
export class RegexComponent {
  private data = inject(DataService);
  protected cfg = inject(ConfigService);
  protected i18n = inject(I18n);

  protected readonly limit = SEARCH_LIMIT;
  protected readonly tab = signal<Tab>('gems');
  protected readonly toast = signal('');

  /* ---------- Gemas ---------- */
  protected readonly query = signal('');
  protected readonly typeFilter = signal<'all' | GemInfo['type']>('all');
  protected readonly attrFilter = signal<'all' | GemInfo['attr']>('all');
  protected readonly selected = signal<string[]>([]);
  protected readonly listName = signal('');

  protected readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    const type = this.typeFilter();
    const attr = this.attrFilter();
    return this.data
      .gems()
      .filter((g) => (type === 'all' || g.type === type) && (attr === 'all' || g.attr === attr) && (!q || g.name.includes(q)))
      .slice(0, 400);
  });

  protected readonly selectedSet = computed(() => new Set(this.selected()));
  protected readonly exact = computed(() => this.cfg.config().regex.exactGemNames);
  protected readonly outputs = computed(() => buildGemSearches(this.selected(), this.exact()));
  protected readonly gemLists = computed(() => this.cfg.config().regex.gemLists);

  protected toggleGem(name: string): void {
    this.selected.update((s) => (s.includes(name) ? s.filter((x) => x !== name) : [...s, name]));
  }

  protected setExact(v: boolean): void {
    this.cfg.patch('regex', { exactGemNames: v });
  }

  protected saveList(): void {
    const name = this.listName().trim();
    if (!name || !this.selected().length) return;
    this.cfg.update((c) => {
      const lists = c.regex.gemLists.filter((l) => l.name !== name);
      lists.unshift({ id: crypto.randomUUID(), name, gems: [...this.selected()] });
      return { ...c, regex: { ...c.regex, gemLists: lists } };
    });
    this.listName.set('');
  }

  protected loadList(id: string): void {
    const l = this.gemLists().find((x) => x.id === id);
    if (l) this.selected.set([...l.gems]);
  }

  protected deleteList(id: string): void {
    this.cfg.update((c) => ({ ...c, regex: { ...c.regex, gemLists: c.regex.gemLists.filter((l) => l.id !== id) } }));
  }

  /** "aftershock ii" → "Aftershock II" */
  protected display(name: string): string {
    return name
      .split(' ')
      .map((w) => (/^(i|ii|iii|iv|v)$/.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
      .join(' ');
  }

  protected attrLabel(attr: string): string {
    return this.i18n.t('regex.attr.' + attr);
  }

  /* ---------- Strings salvas ---------- */
  protected readonly savedFilter = signal('');
  protected readonly editing = signal<SavedString | null>(null);
  protected readonly editVariants = signal('');

  protected readonly saved = computed(() => {
    const q = this.savedFilter().trim().toLowerCase();
    return this.cfg
      .config()
      .regex.saved.filter((s) => !q || s.name.toLowerCase().includes(q) || s.category.toLowerCase().includes(q) || s.variants.some((v) => v.toLowerCase().includes(q)));
  });

  protected readonly savedGroups = computed(() => {
    const map = new Map<string, SavedString[]>();
    for (const s of this.saved()) {
      const k = s.category || '—';
      map.set(k, [...(map.get(k) ?? []), s]);
    }
    return [...map.entries()].map(([category, items]) => ({ category, items }));
  });

  protected newString(): void {
    this.editing.set({ id: '', name: '', category: '', variants: [] });
    this.editVariants.set('');
  }

  protected edit(s: SavedString): void {
    this.editing.set({ ...s });
    this.editVariants.set(s.variants.join('\n'));
  }

  protected patchEditing(field: 'name' | 'category', value: string): void {
    this.editing.update((e) => (e ? { ...e, [field]: value } : e));
  }

  protected saveEditing(): void {
    const e = this.editing();
    if (!e || !e.name.trim()) return;
    const variants = this.editVariants()
      .split(/\r?\n/)
      .map((v) => v.trim())
      .filter(Boolean);
    const item: SavedString = { ...e, id: e.id || crypto.randomUUID(), name: e.name.trim(), category: e.category.trim(), variants };
    this.cfg.update((c) => {
      const list = c.regex.saved.some((s) => s.id === item.id)
        ? c.regex.saved.map((s) => (s.id === item.id ? item : s))
        : [item, ...c.regex.saved];
      return { ...c, regex: { ...c.regex, saved: list } };
    });
    this.editing.set(null);
  }

  protected deleteSaved(id: string): void {
    this.cfg.update((c) => ({ ...c, regex: { ...c.regex, saved: c.regex.saved.filter((s) => s.id !== id) } }));
  }

  protected variantLines(): string[] {
    return this.editVariants().split(/\r?\n/);
  }

  /* ---------- Comum ---------- */
  protected async copy(text: string): Promise<void> {
    await bridge.clipboard.write(text);
    this.toast.set(this.i18n.t('regex.copied'));
    setTimeout(() => this.toast.set(''), 2200);
  }
}
