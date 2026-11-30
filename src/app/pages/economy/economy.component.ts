import { ChangeDetectionStrategy, Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { bridge } from '../../core/bridge';
import { ConfigService } from '../../core/config.service';
import { DataService } from '../../core/data.service';
import { I18n, TPipe } from '../../core/i18n/i18n';
import { IconsService } from '../../core/icons.service';
import { IconComponent } from '../../shared/icon.component';
import { SelectComponent, SelectOption } from '../../shared/select.component';

/** Categorias do poe.ninja com câmbio (as mesmas da checagem de preço). slug = parte do endereço no site. */
export const KINDS: { id: string; label: string; slug: string }[] = [
  { id: 'Currency', label: 'eco.kind.Currency', slug: 'currency' },
  { id: 'Fragments', label: 'eco.kind.Fragments', slug: 'fragments' },
  { id: 'Runes', label: 'eco.kind.Runes', slug: 'runes' },
  { id: 'SoulCores', label: 'eco.kind.SoulCores', slug: 'soul-cores' },
  { id: 'Essences', label: 'eco.kind.Essences', slug: 'essences' },
  { id: 'Idols', label: 'eco.kind.Idols', slug: 'idols' },
  { id: 'UncutGems', label: 'eco.kind.UncutGems', slug: 'uncut-gems' },
  { id: 'LineageSupportGems', label: 'eco.kind.LineageSupportGems', slug: 'lineage-support-gems' },
  { id: 'Abyss', label: 'eco.kind.Abyss', slug: 'abyssal-bones' },
  { id: 'Ritual', label: 'eco.kind.Ritual', slug: 'ritual' },
  { id: 'Expedition', label: 'eco.kind.Expedition', slug: 'expedition' },
  { id: 'Delirium', label: 'eco.kind.Delirium', slug: 'delirium' },
  { id: 'Breach', label: 'eco.kind.Breach', slug: 'breach' },
];

interface Row {
  kind: string;
  id: string;
  name: string;
  icon: string;
  div: number;
  ex: number | null;
  change: number | null;
  /** Preço em Divine em cada um dos últimos 7 dias (derivado da variação do poe.ninja). */
  series: number[];
  detailsId: string;
}

type SortKey = 'name' | 'div' | 'ex' | 'change';
interface Fav {
  k: string;
  id: string;
}

const FAV_KEY = 'gde.econ.fav.v1';
const CDN = 'https://web.poecdn.com';

/**
 * Economia: preços do poe.ninja por categoria, com favoritos, gráficos de 7 dias, painel de detalhes e conversor.
 * Só consulta o poe.ninja (uma vez por categoria, guardado por 30 min); nada é lido da tela do jogo.
 */
@Component({
  selector: 'app-economy',
  imports: [TPipe, FormsModule, IconComponent, SelectComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './economy.component.html',
  styleUrl: './economy.component.scss',
})
export class EconomyComponent implements OnInit {
  private cfg = inject(ConfigService);
  private game = inject(DataService);
  private i18n = inject(I18n);
  private icons = inject(IconsService);

  protected readonly kinds = KINDS;
  protected readonly league = signal('');
  protected readonly mode = signal<'currency' | 'converter'>('currency');
  protected readonly leagues = signal<{ id: string; text: string }[]>([]);
  /** 'fav' ou o id de uma categoria. */
  protected readonly view = signal<string>(this.loadFavs().length ? 'fav' : 'Currency');
  protected readonly filter = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly updated = signal<Date | null>(null);
  protected readonly sortKey = signal<SortKey>('div');
  protected readonly sortDesc = signal(true);
  protected readonly selected = signal<{ kind: string; id: string } | null>(null);
  protected readonly favs = signal<Fav[]>(this.loadFavs());

  /** Dados já carregados nesta liga, por categoria. */
  private readonly data = signal<Record<string, Row[]>>({});
  private rates: Record<string, number> = {};

  constructor() {
    effect(() => {
      try {
        localStorage.setItem(FAV_KEY, JSON.stringify(this.favs()));
      } catch {
        /* sem espaço */
      }
    });
  }

  /* ---------------- dados derivados ---------------- */

  private readonly currencyRows = computed(() => this.data()['Currency'] ?? []);

  /** Cartões de cotação rápida. */
  protected readonly quotes = computed(() => {
    const cur = this.currencyRows();
    const find = (id: string) => cur.find((r) => r.id === id);
    const exRate = this.rates['exalted'] ?? 0;
    const out: { name: string; icon: string; text: string }[] = [];
    const div = find('divine');
    if (div && exRate) out.push({ name: this.game.gameName(div.name), icon: div.icon, text: `${this.fmt(exRate)} ex` });
    const chaos = find('chaos');
    if (chaos && exRate) out.push({ name: this.game.gameName(chaos.name), icon: chaos.icon, text: `${this.fmt(chaos.div * exRate)} ex` });
    const mirror = cur.find((r) => /^mirror/i.test(r.id));
    if (mirror) out.push({ name: this.game.gameName(mirror.name), icon: mirror.icon, text: `${this.fmt(mirror.div)} div` });
    return out;
  });

  /** Linhas da lista atual (categoria ou favoritos), já filtradas e ordenadas. */
  protected readonly rows = computed(() => {
    const q = this.filter().trim().toLowerCase();
    const all = this.data();
    let list: Row[];
    if (q) {
      // Com texto na busca, procura em todas as categorias (as que já foram carregadas).
      list = Object.values(all).flat();
    } else if (this.view() === 'fav') {
      list = this.favs()
        .map((f) => (all[f.k] ?? []).find((r) => r.id === f.id))
        .filter((r): r is Row => !!r);
    } else {
      list = all[this.view()] ?? [];
    }
    list = list.filter((r) => !q || r.name.toLowerCase().includes(q) || this.game.gameName(r.name).toLowerCase().includes(q));
    const key = this.sortKey();
    const dir = this.sortDesc() ? -1 : 1;
    return [...list].sort((a, b) => {
      if (key === 'name') return a.name.localeCompare(b.name) * -dir;
      const x = (key === 'div' ? a.div : key === 'ex' ? (a.ex ?? 0) : (a.change ?? -Infinity)) as number;
      const y = (key === 'div' ? b.div : key === 'ex' ? (b.ex ?? 0) : (b.change ?? -Infinity)) as number;
      return (x - y) * dir;
    });
  });

  /** Opções dos seletores (liga e conversor). */
  protected readonly leagueOptions = computed<SelectOption[]>(() => this.leagues().map((l) => ({ value: l.id, label: l.text })));
  protected readonly convChoices = computed<SelectOption[]>(() => this.currencyRows().map((r) => ({ value: r.id, label: this.game.gameName(r.name) })));
  protected readonly searching = computed(() => this.filter().trim().length > 0);

  protected readonly detail = computed<Row | null>(() => {
    const s = this.selected();
    return s ? ((this.data()[s.kind] ?? []).find((r) => r.id === s.id) ?? null) : null;
  });

  /** Gráfico do painel de detalhes. */
  protected readonly chart = computed(() => {
    const r = this.detail();
    if (!r || r.series.length < 2) return null;
    const W = 520;
    const H = 190;
    const padL = 8;
    const padR = 54;
    const padT = 12;
    const padB = 8;
    const lo = Math.min(...r.series);
    const hi = Math.max(...r.series);
    const span = hi - lo || hi * 0.02 || 1;
    const min = lo - span * 0.15;
    const max = hi + span * 0.15;
    const x = (i: number) => padL + (i / (r.series.length - 1)) * (W - padL - padR);
    const y = (v: number) => padT + (1 - (v - min) / (max - min)) * (H - padT - padB);
    const pts = r.series.map((v, i) => [x(i), y(v)] as const);
    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
    const area = `${line} L${pts[pts.length - 1][0].toFixed(1)} ${H - padB} L${pts[0][0].toFixed(1)} ${H - padB} Z`;
    const grid = [0, 1, 2, 3].map((g) => {
      const v = max - ((max - min) * g) / 3;
      return { y: y(v), label: this.fmt(v) };
    });
    const days = r.series.map((_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (r.series.length - 1 - i));
      return d.toLocaleDateString(this.i18n.locale(), { day: '2-digit', month: 'short' }).replace('.', '');
    });
    const labelIdx = [0, Math.floor((r.series.length - 1) / 2), r.series.length - 1];
    return { W, H, line, area, grid, last: pts[pts.length - 1], labels: labelIdx.map((i) => ({ x: x(i), text: days[i] })), up: (r.change ?? 0) >= 0 };
  });

  /* ---------------- conversor ---------------- */

  protected readonly convFrom = signal('divine');
  protected readonly convTo = signal('exalted');
  protected readonly convAmount = signal(1);
  protected readonly convOptions = computed(() => this.currencyRows());
  protected readonly convResult = computed(() => {
    const cur = this.currencyRows();
    const a = cur.find((r) => r.id === this.convFrom());
    const b = cur.find((r) => r.id === this.convTo());
    if (!a || !b || !b.div) return null;
    return (this.convAmount() * a.div) / b.div;
  });
  protected readonly convIcons = computed(() => {
    const cur = this.currencyRows();
    return { from: cur.find((r) => r.id === this.convFrom())?.icon ?? '', to: cur.find((r) => r.id === this.convTo())?.icon ?? '' };
  });

  /* ---------------- ciclo de vida ---------------- */

  ngOnInit(): void {
    void this.start();
  }

  private async start(): Promise<void> {
    this.busy.set(true);
    try {
      const l = await bridge.price.leagues();
      if (!l.ok) throw new Error(l.error);
      this.leagues.set(l.data.list);
      const wanted = this.cfg.config().price.league;
      this.league.set(wanted && l.data.list.some((x) => x.id === wanted) ? wanted : l.data.suggested);
      await this.loadView();
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : String(e));
    } finally {
      this.busy.set(false);
    }
  }

  /** Carrega as categorias necessárias para a tela atual (e a Moedas, para cartões e conversor). */
  protected async loadView(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      const need = new Set<string>(['Currency']);
      if (this.view() === 'fav') this.favs().forEach((f) => need.add(f.k));
      else need.add(this.view());
      await Promise.all([...need].filter((k) => !this.data()[k]).map((k) => this.loadKind(k)));
      this.updated.set(new Date());
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : String(e));
    } finally {
      this.busy.set(false);
    }
  }

  private async loadKind(kind: string): Promise<void> {
    await this.icons.load();
    const r = await bridge.price.ninja(this.league(), kind);
    if (!r.ok) throw new Error(r.error);
    if (!r.data) return;
    const exRate = r.data.rates['exalted'];
    if (kind === 'Currency' || !Object.keys(this.rates).length) this.rates = r.data.rates;
    const rows: Row[] = Object.entries(r.data.lines).map(([id, l]) => ({
      kind,
      id,
      name: l.name,
      icon: this.icons.get(l.name) || (l.image ? CDN + l.image : ''),
      div: l.value,
      ex: exRate ? l.value * exRate : null,
      change: l.change,
      series: this.series(l.value, l.change, l.spark ?? []),
      detailsId: l.detailsId,
    }));
    this.data.update((d) => ({ ...d, [kind]: rows }));
  }

  /** O poe.ninja dá a variação acumulada de cada dia; converte de volta para o preço em Divine. */
  private series(now: number, total: number | null, spark: number[]): number[] {
    if (!spark.length || total === null || total <= -100) return [];
    const base = now / (1 + total / 100);
    return spark.map((p) => base * (1 + p / 100));
  }

  protected async refresh(): Promise<void> {
    this.data.set({});
    await this.loadView();
  }

  protected async setLeague(id: string): Promise<void> {
    this.league.set(id);
    this.data.set({});
    this.selected.set(null);
    await this.loadView();
  }

  /** Ao digitar, carrega as categorias que faltam para a busca olhar em todas. */
  protected async onFilter(v: string): Promise<void> {
    this.filter.set(v);
    if (v.trim().length < 1) return;
    const missing = KINDS.map((k) => k.id).filter((k) => !this.data()[k]);
    if (!missing.length || this.loadingAll) return;
    this.loadingAll = true;
    this.busy.set(true);
    try {
      await Promise.all(missing.map((k) => this.loadKind(k).catch(() => undefined)));
      this.updated.set(new Date());
    } finally {
      this.loadingAll = false;
      this.busy.set(false);
    }
  }
  private loadingAll = false;

  protected async setView(v: string): Promise<void> {
    this.view.set(v);
    this.selected.set(null);
    await this.loadView();
  }

  /* ---------------- interação ---------------- */

  protected sort(k: SortKey): void {
    if (this.sortKey() === k) this.sortDesc.set(!this.sortDesc());
    else {
      this.sortKey.set(k);
      this.sortDesc.set(k !== 'name');
    }
  }

  protected isFav(r: Row): boolean {
    return this.favs().some((f) => f.k === r.kind && f.id === r.id);
  }

  protected toggleFav(r: Row, ev?: Event): void {
    ev?.stopPropagation();
    this.favs.update((l) => (this.isFav(r) ? l.filter((f) => !(f.k === r.kind && f.id === r.id)) : [...l, { k: r.kind, id: r.id }]));
  }

  protected pick(r: Row): void {
    this.selected.set({ kind: r.kind, id: r.id });
  }

  protected swapConv(): void {
    const a = this.convFrom();
    this.convFrom.set(this.convTo());
    this.convTo.set(a);
  }

  /** Nome da categoria no idioma do jogo (inglês oficial ou português do PoE2DB). */
  protected kindLabel(kind: string): string {
    return this.game.term('kind.' + kind);
  }

  /** Nome do item no idioma do jogo (inglês, ou português oficial do PoE2DB quando houver). */
  protected nm(name: string): string {
    return this.game.gameName(name);
  }

  /** Abre a página do item no poe.ninja. */
  protected openNinja(r: Row): void {
    const slug = KINDS.find((k) => k.id === r.kind)?.slug ?? 'currency';
    let lg = this.league().toLowerCase();
    const hc = lg.startsWith('hc ');
    lg = lg.replace(/^hc /, '').replace(/[^a-z0-9]/g, '') + (hc ? 'hc' : '');
    void bridge.files.openExternal(`https://poe.ninja/poe2/economy/${lg}/${slug}/${r.detailsId}`);
  }

  protected fmt(n: number): string {
    const r = n >= 100 ? Math.round(n) : n >= 10 ? Math.round(n * 10) / 10 : Math.round(n * 100) / 100;
    return r.toLocaleString(this.i18n.locale());
  }

  /** Mini-gráfico da linha da tabela. */
  protected spark(r: Row): string {
    if (r.series.length < 2) return '';
    const lo = Math.min(...r.series);
    const hi = Math.max(...r.series);
    const span = hi - lo || 1;
    return r.series.map((v, i) => `${i ? 'L' : 'M'}${((i / (r.series.length - 1)) * 70).toFixed(1)} ${(20 - ((v - lo) / span) * 18 - 1).toFixed(1)}`).join(' ');
  }

  protected time(): string {
    const d = this.updated();
    return d ? d.toLocaleTimeString(this.i18n.locale(), { hour: '2-digit', minute: '2-digit' }) : '';
  }

  private loadFavs(): Fav[] {
    try {
      return JSON.parse(localStorage.getItem(FAV_KEY) ?? '[]') as Fav[];
    } catch {
      return [];
    }
  }
}
