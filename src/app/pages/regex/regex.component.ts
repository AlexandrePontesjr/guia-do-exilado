import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { bridge } from '../../core/bridge';
import { ConfigService } from '../../core/config.service';
import { I18n, TPipe } from '../../core/i18n/i18n';
import { SEARCH_LIMIT } from '../../core/regex';
import { VENDOR_CLASSES, VENDOR_GROUPS, VendorGroup, buildVendorRegex } from '../../core/vendor-regex';
import type { SavedString } from '../../core/models';
import { REGEX_LIBRARY } from '../../core/regex-library';
import { IconComponent } from '../../shared/icon.component';
import { RegexSettingsComponent } from '../../shared/feature-settings.component';

type Tab = 'vendor' | 'library' | 'saved' | 'settings';

/**
 * Módulo Regex: gera buscas e só as copia para a área de transferência.
 * O jogador cola no jogo (Ctrl+F, Ctrl+V) — nenhuma tecla é enviada ao jogo.
 */
@Component({
  selector: 'app-regex',
  imports: [TPipe, IconComponent, FormsModule, RegexSettingsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './regex.component.html',
  styleUrl: './regex.component.scss',
})
export class RegexComponent {
  protected cfg = inject(ConfigService);
  protected i18n = inject(I18n);

  protected readonly limit = SEARCH_LIMIT;
  /** Aba inicial; aceita #/regex?tab=library|saved (links e testes). */
  protected readonly tab = signal<Tab>((/[?&]tab=(library|saved|settings)/.exec(location.hash)?.[1] as Tab) ?? 'vendor');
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

  /* ---- Tudo visível: classes, propriedades e modificadores com ícones ---- */
  protected readonly saving = signal(false);

  /** Ícones de traço fino (cobre) de cada grupo, como no wireframe. */
  protected readonly groupIcon: Record<string, string> = {
    armour: 'shirt',
    offhand: 'shield',
    weapon1h: 'sword',
    weapon2h: 'swords',
    jewellery: 'gem',
    rarity: 'gem',
    defence: 'shield',
    props: 'target',
    damage: 'flame',
    speed: 'bolt',
    res: 'shield',
    defmods: 'heart',
    skills: 'spark',
    attr: 'dumbbell',
    other: 'gem',
  };

  protected readonly propGroups = VENDOR_GROUPS.filter((g) => ['rarity', 'defence', 'props'].includes(g.id));
  /** Ordem de exibição dos modificadores (catálogo). */
  protected readonly modView = ['damage', 'speed', 'res', 'defmods', 'skills', 'attr', 'other']
    .map((id) => VENDOR_GROUPS.find((g) => g.id === id))
    .filter((g): g is VendorGroup => !!g);

  protected groupName(g: VendorGroup): string {
    return this.cfg.config().ui?.gameNames === 'pt' ? g.pt : this.i18n.lang() === 'en' ? g.en : g.pt;
  }

  /** Cor da raridade (Normal, Magic, Rare) como no jogo. */
  protected rarityClass(id: string): string {
    return id === 'magic' ? 'r-magic' : id === 'rare' ? 'r-rare' : '';
  }

  protected selectedIn(kind: 'c' | 'm', g: VendorGroup): number {
    return g.options.filter((o) => (kind === 'c' ? this.classes().has(o.id) : this.isOn(g.id, o.id))).length;
  }

  protected readonly totalSelected = computed(() => this.classes().size);

  /** Todas as opções do grupo marcadas? */
  protected allOn(kind: 'c' | 'm', g: VendorGroup): boolean {
    return g.options.length > 0 && this.selectedIn(kind, g) === g.options.length;
  }

  /** Marca todas as opções do grupo (ou desmarca, se já estiverem todas marcadas). */
  protected toggleAll(kind: 'c' | 'm', g: VendorGroup): void {
    const on = !this.allOn(kind, g);
    if (kind === 'c') {
      this.classes.update((s) => {
        const n = new Set(s);
        for (const o of g.options) on ? n.add(o.id) : n.delete(o.id);
        return n;
      });
    } else {
      this.options.update((s) => {
        const n = new Set(s);
        for (const o of g.options) on ? n.add(g.id + ':' + o.id) : n.delete(g.id + ':' + o.id);
        return n;
      });
    }
  }

  /**
   * Contexto: com certos equipamentos escolhidos, os modificadores mais úteis ganham destaque.
   * Nada é escondido nem reordenado.
   */
  private readonly ctx = computed(() => {
    const cls = this.classes();
    const spell = ['wands', 'sceptres', 'staves', 'foci'].some((c) => cls.has(c));
    const attack = ['bows', 'crossbows', 'spears', 'claws', 'daggers', 'flails', 'maces1', 'maces2', 'qstaves', 'talismans', 'swords1', 'swords2', 'axes1', 'axes2'].some((c) => cls.has(c));
    const armour = ['helmets', 'body', 'gloves', 'boots', 'shields', 'bucklers'].some((c) => cls.has(c));
    const jewel = ['amulets', 'rings', 'belts'].some((c) => cls.has(c));
    const hot = new Set<string>();
    if (spell) ['damage:spelldmg', 'speed:cspd', 'skills:spell', 'skills:anyskill', 'defmods:mana', 'defmods:spirit'].forEach((k) => hot.add(k));
    if (attack) ['damage:flatphys', 'damage:flatele', 'damage:incphys', 'speed:aspd', 'speed:crit', 'skills:anyskill'].forEach((k) => hot.add(k));
    if (armour) ['defence:ar', 'defence:ev', 'defence:es', 'defmods:life', 'defmods:esmod'].forEach((k) => hot.add(k));
    if (jewel) ['defmods:life', 'defmods:spirit', 'attr:str', 'attr:dex', 'attr:int'].forEach((k) => hot.add(k));
    if (armour || jewel) ['res:fire', 'res:cold', 'res:light', 'res:chaos', 'res:allres'].forEach((k) => hot.add(k));
    if (cls.has('boots')) hot.add('move');
    return hot;
  });

  protected isHot(group: string, id: string): boolean {
    return this.ctx().has(group + ':' + id);
  }

  protected readonly moveHot = computed(() => this.ctx().has('move'));

  protected clearSel(kind: 'c' | 'm', id: string, group?: string): void {
    if (kind === 'c') this.toggleClass(id);
    else this.toggleOption(group ?? '', id);
  }

  /** Itens escolhidos para o resumo (com nome no idioma escolhido). */
  protected readonly picked = computed(() => {
    const pick = (groups: VendorGroup[], has: (g: string, id: string) => boolean, kind: 'c' | 'm') =>
      groups.flatMap((g) => g.options.filter((o) => has(g.id, o.id)).map((o) => ({ kind, group: g.id, id: o.id, name: this.label(o).main })));
    const props = ['rarity', 'defence', 'props'];
    const all = pick(VENDOR_GROUPS, (g, id) => this.isOn(g, id), 'm');
    return {
      classes: pick(VENDOR_CLASSES, (_g, id) => this.classes().has(id), 'c'),
      mods: all.filter((m) => !props.includes(m.group)),
      props: all.filter((m) => props.includes(m.group)),
    };
  });

  protected saveNow(): void {
    if (!this.saving()) {
      this.saving.set(true);
      return;
    }
    this.saveVendor();
    if (!this.saveName().trim()) this.saving.set(false);
  }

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
    this.saving.set(false);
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
    this.saving.set(false);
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

  protected readonly libSection = signal<'all' | 'essentials' | 'class' | 'favs'>('all');
  protected readonly libOpen = signal<Set<string>>(new Set());

  protected readonly libItems = computed(() => {
    const q = this.libFilter().trim().toLowerCase();
    const pt = this.i18n.lang() !== 'en';
    const sec = this.libSection();
    const savedTexts = new Set(this.cfg.config().regex.saved.filter((s) => s.fav).flatMap((s) => s.variants));
    return REGEX_LIBRARY.map((e) => ({ ...e, ...(pt ? e.pt : e.en), fav: savedTexts.has(e.text) }))
      .filter((e) => sec === 'all' || (sec === 'favs' ? e.fav : e.section === sec))
      .filter((e) => !q || e.name.toLowerCase().includes(q) || e.desc.toLowerCase().includes(q) || e.text.toLowerCase().includes(q));
  });

  protected toggleRx(id: string): void {
    this.libOpen.update((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  }

  /** Estrela da biblioteca: guarda como favorita em "Minhas Regex" ou tira a favorita. */
  protected libStar(e: { name: string; text: string; fav: boolean }): void {
    if (!e.fav) return this.saveFromLibrary(e);
    this.cfg.update((c) => ({ ...c, regex: { ...c.regex, saved: c.regex.saved.map((s) => (s.variants.includes(e.text) ? { ...s, fav: false } : s)) } }));
  }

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

  protected readonly savedOpen = signal<Set<string>>(new Set());

  /** Acesso rápido: as favoritas na ordem do menu F6 (as 9 primeiras ganham número). */
  protected readonly quickList = computed(() => {
    const q = this.savedFilter().trim().toLowerCase();
    const all = this.cfg.config().regex.saved.filter((s) => s.fav && s.variants.length);
    return all.filter((s) => !q || s.name.toLowerCase().includes(q)).map((s) => ({ ...s, no: all.indexOf(s) + 1 }));
  });

  protected readonly otherList = computed(() => {
    const q = this.savedFilter().trim().toLowerCase();
    return this.cfg
      .config()
      .regex.saved.filter((s) => !(s.fav && s.variants.length))
      .filter((s) => !q || s.name.toLowerCase().includes(q) || s.category.toLowerCase().includes(q) || s.variants.some((v) => v.toLowerCase().includes(q)));
  });

  protected toggleSavedRx(id: string): void {
    this.savedOpen.update((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  }

  /** Sobe ou desce uma favorita na ordem do menu rápido. */
  protected moveFav(id: string, dir: -1 | 1): void {
    this.cfg.update((c) => {
      const list = [...c.regex.saved];
      const favIdx = list.map((s, i) => (s.fav && s.variants.length ? i : -1)).filter((i) => i >= 0);
      const pos = favIdx.findIndex((i) => list[i].id === id);
      const swap = pos + dir;
      if (pos < 0 || swap < 0 || swap >= favIdx.length) return c;
      [list[favIdx[pos]], list[favIdx[swap]]] = [list[favIdx[swap]], list[favIdx[pos]]];
      return { ...c, regex: { ...c.regex, saved: list } };
    });
  }

  /** Ícone pelo nome da busca (igual ao do menu rápido do jogo). */
  protected iconFor(name: string): string {
    const n = name.toLowerCase();
    if (/bota|boot|moviment|movement|speed/.test(n)) return 'route';
    if (/resist|armou?r|armadura|escudo|shield|defes/.test(n)) return 'shield';
    if (/vida|life|heart/.test(n)) return 'heart';
    if (/mana|spirit|esp[ií]rito/.test(n)) return 'drop';
    if (/gema|gem|n[ií]vel|level|skill|habilidade/.test(n)) return 'gem';
    if (/arma|weapon|bow|arco|sword|espada|dano|damage/.test(n)) return 'sword';
    return 'bookmark';
  }

  protected readonly dragId = signal<string | null>(null);

  /** Número (1–9) da favorita no menu rápido do jogo: segue a ordem da lista. */
  protected favNo(id: string): number {
    const favs = this.cfg.config().regex.saved.filter((x) => x.fav && x.variants.length);
    const i = favs.findIndex((x) => x.id === id);
    return i >= 0 && i < 9 ? i + 1 : 0;
  }

  /** Arrasta um cartão para antes de outro: a ordem define os números do menu rápido. */
  protected dropOn(targetId: string): void {
    const from = this.dragId();
    this.dragId.set(null);
    if (!from || from === targetId) return;
    this.cfg.update((c) => {
      const list = [...c.regex.saved];
      const i = list.findIndex((s) => s.id === from);
      if (i < 0) return c;
      const [moved] = list.splice(i, 1);
      const j = list.findIndex((s) => s.id === targetId);
      list.splice(j < 0 ? list.length : j, 0, moved);
      return { ...c, regex: { ...c.regex, saved: list } };
    });
  }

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
