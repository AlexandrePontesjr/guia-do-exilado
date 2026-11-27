import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { bridge } from '../../core/bridge';
import { ConfigService } from '../../core/config.service';
import { I18n, TPipe } from '../../core/i18n/i18n';
import { SEARCH_LIMIT } from '../../core/regex';
import { VENDOR_CLASSES, VENDOR_GROUPS, buildVendorRegex } from '../../core/vendor-regex';
import type { SavedString } from '../../core/models';
import { IconComponent } from '../../shared/icon.component';

type Tab = 'vendor' | 'saved';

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
  protected cfg = inject(ConfigService);
  protected i18n = inject(I18n);

  protected readonly limit = SEARCH_LIMIT;
  protected readonly tab = signal<Tab>('vendor');
  protected readonly toast = signal('');

  /* ---------- Vendedor ---------- */
  protected readonly classGroups = VENDOR_CLASSES;
  protected readonly modGroups = VENDOR_GROUPS;
  protected readonly moveOptions = [0, 10, 15, 20, 25, 30];
  protected readonly classes = signal<Set<string>>(new Set());
  protected readonly options = signal<Set<string>>(new Set());
  protected readonly modMode = signal<'any' | 'all'>('any');
  protected readonly moveSpeed = signal(0);
  protected readonly minItemLevel = signal(0);
  protected readonly maxReqLevel = signal(0);
  protected readonly saveName = signal('');

  protected readonly result = computed(() =>
    buildVendorRegex({
      classes: this.classes(),
      options: this.options(),
      modMode: this.modMode(),
      moveSpeed: this.moveSpeed(),
      minItemLevel: this.minItemLevel(),
      maxReqLevel: this.maxReqLevel(),
    }),
  );

  /** Nome da opção conforme a preferência de nomes do jogo (inglês, português ou os dois). */
  protected label(o: { en: string; pt: string }): { main: string; sub: string } {
    const mode = this.cfg.config().ui?.gameNames ?? 'both';
    if (mode === 'en' || this.i18n.lang() === 'en') return { main: o.en, sub: mode === 'both' && o.pt !== o.en ? o.pt : '' };
    if (mode === 'pt') return { main: o.pt, sub: '' };
    return { main: o.pt, sub: o.pt !== o.en ? o.en : '' };
  }

  protected toggleClass(id: string): void {
    this.classes.update((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  }

  protected toggleOption(group: string, id: string): void {
    const key = group + ':' + id;
    this.options.update((s) => {
      const n = new Set(s);
      n.has(key) ? n.delete(key) : n.add(key);
      return n;
    });
  }

  protected isOn(group: string, id: string): boolean {
    return this.options().has(group + ':' + id);
  }

  protected num(v: string, max = 99): number {
    const n = Math.floor(Number(v) || 0);
    return Math.max(0, Math.min(max, n));
  }

  protected resetVendor(): void {
    this.classes.set(new Set());
    this.options.set(new Set());
    this.moveSpeed.set(0);
    this.minItemLevel.set(0);
    this.maxReqLevel.set(0);
  }

  /** Guarda a busca atual na biblioteca de strings salvas. */
  protected saveVendor(): void {
    const text = this.result().text;
    const name = this.saveName().trim();
    if (!text || !name) return;
    this.cfg.update((c) => ({
      ...c,
      regex: { ...c.regex, saved: [{ id: crypto.randomUUID(), name, category: this.i18n.t('regex.vendor.category'), variants: [text] }, ...c.regex.saved] },
    }));
    this.saveName.set('');
    this.flash(this.i18n.t('regex.vendor.savedOk'));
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

  private flash(msg: string): void {
    this.toast.set(msg);
    setTimeout(() => this.toast.set(''), 2200);
  }
}
