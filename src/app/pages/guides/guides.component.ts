import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { bridge } from '../../core/bridge';
import { DataService } from '../../core/data.service';
import { GuideIconsService } from '../../core/guides/guide-icons.service';
import { GUIDE_CATEGORIES, GUIDE_LEVELS, type Guide, type GuideBlock, type GuideCategory, type GuideLevel } from '../../core/guides/guide-types';
import { guidesFor } from '../../core/guides/guides-index';
import { I18n, TPipe } from '../../core/i18n/i18n';
import { IconComponent } from '../../shared/icon.component';
import { DecisionTreeComponent } from './decision-tree.component';
import { WorkshopComponent } from './workshop.component';

const KEY = 'gde.guides.v1';
const KEY2 = 'gde.guides.v2';

interface Seg {
  t: string;
  b: boolean;
}

/** Dados do leitor guardados no aparelho (favoritos, ler mais tarde, histórico, lidos). */
interface Saved {
  fav: string[];
  later: string[];
  recent: string[];
  done: string[];
}

type View = 'all' | 'fav' | 'later' | 'recent';

/** Minúsculas e sem acentos, para a busca. */
const norm = (s: string): string => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function blockText(b: GuideBlock): string {
  switch (b.t) {
    case 'p':
    case 'callout':
      return b.text;
    case 'rarity':
    case 'cur':
      return b.items.map((i) => i.name + ' ' + i.desc).join(' ');
    case 'flow':
      return b.note + ' ' + b.curName;
    case 'table':
      return [...b.head, ...b.rows.flat()].join(' ');
    case 'code':
      return b.label + ' ' + b.pattern + ' ' + (b.note ?? '');
    case 'image':
      return b.alt + ' ' + (b.caption ?? '');
    default:
      return '';
  }
}

/**
 * Aba Guias: biblioteca (busca, categorias, dificuldade, favoritos, ler mais tarde, histórico) e leitor com
 * capítulos. O conteúdo vive em core/guides. Ícones das currencies vêm do poe.ninja; sem rede, o guia funciona sem eles.
 */
@Component({
  selector: 'app-guides',
  imports: [TPipe, IconComponent, WorkshopComponent, DecisionTreeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './guides.component.html',
  styleUrl: './guides.component.scss',
})
export class GuidesComponent {
  protected icons = inject(GuideIconsService);
  private game = inject(DataService);
  private i18n = inject(I18n);
  /** Guias no idioma da interface. */
  private readonly all = computed(() => guidesFor(this.i18n.lang()));

  protected readonly categories = GUIDE_CATEGORIES;
  protected readonly levels = GUIDE_LEVELS;

  /** Guia aberto (null = biblioteca). */
  protected readonly openId = signal<string | null>(null);
  protected readonly chapter = signal(0);

  // Filtros da biblioteca
  protected readonly query = signal('');
  protected readonly cat = signal<GuideCategory | 'all'>('all');
  protected readonly level = signal<GuideLevel | null>(null);
  protected readonly view = signal<View>('all');

  private progress: Record<string, number> = this.loadProgress();
  protected readonly saved = signal<Saved>(this.loadSaved());
  protected readonly copiedPattern = signal('');

  protected readonly guide = computed<Guide | null>(() => this.all().find((g) => g.id === this.openId()) ?? null);
  protected readonly current = computed(() => this.guide()?.chapters[this.chapter()] ?? null);

  /** Texto pesquisável de cada guia (título, descrição, capítulos e conteúdo), sem acentos. */
  private readonly index = computed(
    () =>
      new Map<string, string>(
        this.all().map((g) => [
          g.id,
          norm([g.title, g.desc, ...g.chapters.map((c) => [c.title, c.intro ?? '', ...c.blocks.map(blockText)].join(' '))].join(' ')),
        ]),
      ),
  );

  protected readonly filtered = computed<Guide[]>(() => {
    const words = norm(this.query().trim()).split(/\s+/).filter(Boolean);
    const cat = this.cat();
    const lvl = this.level();
    const view = this.view();
    const s = this.saved();
    const idx = this.index();
    const list = this.all().filter((g) => {
      if (cat !== 'all' && g.category !== cat) return false;
      if (lvl && g.level !== lvl) return false;
      if (view === 'fav' && !s.fav.includes(g.id)) return false;
      if (view === 'later' && !s.later.includes(g.id)) return false;
      if (view === 'recent' && !s.recent.includes(g.id)) return false;
      const text = idx.get(g.id) ?? '';
      return words.every((w) => text.includes(w));
    });
    return view === 'recent' ? [...list].sort((a, b) => s.recent.indexOf(a.id) - s.recent.indexOf(b.id)) : list;
  });

  protected readonly hasFilter = computed(() => !!this.query().trim() || this.cat() !== 'all' || !!this.level() || this.view() !== 'all');

  constructor() {
    this.icons.load();
    effect(() => {
      const g = this.openId();
      if (g) {
        this.progress[g] = this.chapter();
        try {
          localStorage.setItem(KEY, JSON.stringify(this.progress));
        } catch {
          /* sem espaço */
        }
      }
    });
    effect(() => {
      const v = this.saved();
      try {
        localStorage.setItem(KEY2, JSON.stringify(v));
      } catch {
        /* sem espaço */
      }
    });
  }

  private loadProgress(): Record<string, number> {
    try {
      return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, number>;
    } catch {
      return {};
    }
  }

  private loadSaved(): Saved {
    try {
      const v = JSON.parse(localStorage.getItem(KEY2) ?? '{}') as Partial<Saved>;
      const arr = (x: unknown): string[] => (Array.isArray(x) ? x.filter((i): i is string => typeof i === 'string') : []);
      return { fav: arr(v.fav), later: arr(v.later), recent: arr(v.recent), done: arr(v.done) };
    } catch {
      return { fav: [], later: [], recent: [], done: [] };
    }
  }

  protected open(g: Guide): void {
    this.openId.set(g.id);
    this.chapter.set(Math.min(this.progress[g.id] ?? 0, g.chapters.length - 1));
    this.saved.update((s) => ({ ...s, recent: [g.id, ...s.recent.filter((i) => i !== g.id)].slice(0, 20) }));
  }

  protected back(): void {
    this.openId.set(null);
  }

  protected go(i: number): void {
    this.chapter.set(i);
    document.querySelector('.guides-body')?.closest('.content')?.scrollTo({ top: 0 });
    const g = this.guide();
    if (g && i === g.chapters.length - 1) {
      this.saved.update((s) => (s.done.includes(g.id) ? s : { ...s, done: [...s.done, g.id] }));
    }
  }

  protected next(): void {
    const g = this.guide();
    if (g && this.chapter() < g.chapters.length - 1) this.go(this.chapter() + 1);
  }

  protected prev(): void {
    if (this.chapter() > 0) this.go(this.chapter() - 1);
  }

  protected isFav(id: string): boolean {
    return this.saved().fav.includes(id);
  }

  protected isLater(id: string): boolean {
    return this.saved().later.includes(id);
  }

  protected toggle(list: 'fav' | 'later', id: string, ev?: Event): void {
    ev?.stopPropagation();
    this.saved.update((s) => ({ ...s, [list]: s[list].includes(id) ? s[list].filter((i) => i !== id) : [...s[list], id] }));
  }

  protected count(view: View): number {
    const s = this.saved();
    return view === 'fav' ? s.fav.length : view === 'later' ? s.later.length : s.recent.length;
  }

  protected clearFilters(): void {
    this.query.set('');
    this.cat.set('all');
    this.level.set(null);
    this.view.set('all');
  }

  protected setView(v: View): void {
    this.view.set(this.view() === v ? 'all' : v);
  }

  protected setLevel(l: GuideLevel): void {
    this.level.set(this.level() === l ? null : l);
  }

  /** Há capítulo salvo além do primeiro (selo "Continuar"). */
  protected started(id: string): boolean {
    return (this.progress[id] ?? 0) > 0 && !this.isDone(id);
  }

  protected isDone(id: string): boolean {
    return this.saved().done.includes(id);
  }

  /** Busca do exemplo no idioma do jogo (a busca compara com o texto do cliente); null = ainda não existe em português. */
  protected patt(b: { pattern: string; patternPt?: string }): string | null {
    if (this.game.namesMode() !== 'pt' || b.patternPt === undefined) return b.pattern;
    return b.patternPt || null;
  }

  protected async copy(pattern: string): Promise<void> {
    await bridge.clipboard.write(pattern);
    this.copiedPattern.set(pattern);
    setTimeout(() => this.copiedPattern.set(''), 1600);
  }

  /** Divide "texto **negrito** texto" em pedaços, sem usar innerHTML. */
  protected segs(text: string): Seg[] {
    return this.game.localize(text).split('**').map((t, i) => ({ t, b: i % 2 === 1 }));
  }

  /**
   * Colunas da tabela. Com 2 colunas, a proporção segue o tamanho do texto (explicações longas ganham espaço);
   * com mais, a primeira é estreita (ex.: nível).
   */
  protected cols(n: number, rows: string[][]): string {
    if (n > 2) return `minmax(3.5rem, 0.45fr) repeat(${n - 1}, minmax(0, 1fr))`;
    const avg = (i: number): number => (rows.reduce((sum, r) => sum + (r[i]?.length ?? 0), 0) || 1) / (rows.length || 1);
    return avg(1) > avg(0) * 2 ? '1fr 2.4fr' : '1.6fr 1fr';
  }

  protected num(i: number): string {
    return String(i + 1).padStart(2, '0');
  }

  /** Raridade no idioma do jogo. */
  protected rarityLabel(r: string): string {
    return this.game.term('rarity.' + r);
  }

  /** Nome de item/currency no idioma do jogo (inglês, ou português oficial do PoE2DB). */
  protected gn(name: string): string {
    return this.game.gameName(name);
  }

  /** Troca nomes do jogo citados no texto pelo idioma do jogo (só age no modo português). */
  protected loc(text: string): string {
    return this.game.localize(text);
  }

  protected openLink(url: string): void {
    void bridge.files.openExternal(url);
  }
}
