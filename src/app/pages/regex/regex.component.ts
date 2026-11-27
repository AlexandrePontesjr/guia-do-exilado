import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { bridge } from '../../core/bridge';
import { ConfigService } from '../../core/config.service';
import { I18n, TPipe } from '../../core/i18n/i18n';
import { SEARCH_LIMIT } from '../../core/regex';
import { VENDOR_CLASSES, VENDOR_GROUPS, buildVendorRegex } from '../../core/vendor-regex';
import type { SavedString } from '../../core/models';
import { REGEX_LIBRARY } from '../../core/regex-library';
import { IconComponent } from '../../shared/icon.component';

type Tab = 'vendor' | 'library' | 'saved';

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
  /** Aba inicial; aceita #/regex?tab=library|saved (links e testes). */
  protected readonly tab = signal<Tab>((/[?&]tab=(library|saved)/.exec(location.hash)?.[1] as Tab) ?? 'vendor');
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
    // Nomes do jogo no idioma escolhido (só inglês ou só português).
    return { main: this.cfg.config().ui?.gameNames === 'pt' ? o.pt : o.en, sub: '' };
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

  /**
   * "O que esta busca encontra?": a seleção atual em linguagem simples,
   * para quem não sabe ler a expressão.
   */
  protected readonly explain = computed(() => {
    const names = (groups: typeof VENDOR_CLASSES, has: (g: string, id: string) => boolean) =>
      groups.flatMap((g) => g.options.filter((o) => has(g.id, o.id)).map((o) => this.label(o).main));
    const classes = names(VENDOR_CLASSES, (_g, id) => this.classes().has(id));
    const mods = names(VENDOR_GROUPS, (g, id) => this.isOn(g, id));
    if (this.moveSpeed()) mods.unshift(this.i18n.t('regex.explain.move', { n: this.moveSpeed() }));
    const extra: string[] = [];
    if (this.minItemLevel()) extra.push(this.i18n.t('regex.explain.ilvl', { n: this.minItemLevel() }));
    if (this.maxReqLevel()) extra.push(this.i18n.t('regex.explain.req', { n: this.maxReqLevel() }));
    return { classes, mods, extra };
  });

  /* ---------- Biblioteca (buscas prontas) ---------- */
  protected readonly libFilter = signal('');
  protected readonly library = computed(() => {
    const q = this.libFilter().trim().toLowerCase();
    const pt = this.i18n.lang() !== 'en';
    const list = REGEX_LIBRARY.map((e) => ({ ...e, ...(pt ? e.pt : e.en) })).filter(
      (e) => !q || e.name.toLowerCase().includes(q) || e.desc.toLowerCase().includes(q) || e.text.toLowerCase().includes(q),
    );
    return [
      { id: 'essentials', items: list.filter((e) => e.section === 'essentials') },
      { id: 'class', items: list.filter((e) => e.section === 'class') },
    ].filter((g) => g.items.length);
  });

  /** Copia uma busca da biblioteca para "Minhas Regex" (já como favorita). */
  protected saveFromLibrary(e: { name: string; text: string }): void {
    this.cfg.update((c) => ({
      ...c,
      regex: { ...c.regex, saved: [{ id: crypto.randomUUID(), name: e.name, category: this.i18n.t('regex.tab.library'), variants: [e.text], fav: true }, ...c.regex.saved] },
    }));
    this.flash(this.i18n.t('regex.lib.savedOk'));
  }

  /* ---------- Minhas Regex (strings salvas) ---------- */
  protected readonly savedFilter = signal('');
  protected readonly onlyFav = signal(false);
  protected readonly importing = signal<string | null>(null);
  protected readonly editing = signal<SavedString | null>(null);
  protected readonly editVariants = signal('');

  protected readonly saved = computed(() => {
    const q = this.savedFilter().trim().toLowerCase();
    return this.cfg
      .config()
      .regex.saved.filter((s) => !this.onlyFav() || s.fav)
      .filter((s) => !q || s.name.toLowerCase().includes(q) || s.category.toLowerCase().includes(q) || s.variants.some((v) => v.toLowerCase().includes(q)))
      .sort((a, b) => Number(!!b.fav) - Number(!!a.fav));
  });

  protected toggleFav(id: string): void {
    this.cfg.update((c) => ({ ...c, regex: { ...c.regex, saved: c.regex.saved.map((s) => (s.id === id ? { ...s, fav: !s.fav } : s)) } }));
  }

  /** Coleção inteira em texto (para compartilhar junto com guias de build). */
  protected async exportCollection(): Promise<void> {
    const items = this.cfg.config().regex.saved.map(({ name, category, variants, fav }) => ({ name, category, variants, fav: !!fav }));
    await bridge.clipboard.write(JSON.stringify({ app: 'guia-do-exilado', kind: 'regex-collection', items }));
    this.flash(this.i18n.t('regex.saved.exported'));
  }

  protected importCollection(): void {
    try {
      const o = JSON.parse((this.importing() ?? '').trim());
      if (o?.kind !== 'regex-collection' || !Array.isArray(o.items)) throw new Error();
      const items: SavedString[] = o.items
        .filter((i: unknown) => i && typeof (i as SavedString).name === 'string' && Array.isArray((i as SavedString).variants))
        .slice(0, 300)
        .map((i: SavedString) => ({
          id: crypto.randomUUID(),
          name: String(i.name).slice(0, 80),
          category: String(i.category ?? '').slice(0, 40),
          variants: i.variants.filter((v) => typeof v === 'string').map((v) => v.slice(0, 500)).slice(0, 10),
          fav: !!i.fav,
        }));
      if (!items.length) throw new Error();
      this.cfg.update((c) => ({ ...c, regex: { ...c.regex, saved: [...items, ...c.regex.saved] } }));
      this.importing.set(null);
      this.flash(this.i18n.t('regex.saved.imported', { n: items.length }));
    } catch {
      this.flash(this.i18n.t('regex.saved.importBad'));
    }
  }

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
