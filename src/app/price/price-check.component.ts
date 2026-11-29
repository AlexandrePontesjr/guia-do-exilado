import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, HostListener, OnDestroy, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { bridge } from '../core/bridge';
import { ConfigService } from '../core/config.service';
import { TPipe, I18n } from '../core/i18n/i18n';
import { parseItem, type ParsedItem } from '../core/item-parser';
import { buildPlan, withRange, type ItemFilterState, type Listing, type PricePlan, type StatFilter } from '../core/price/price-build';
import { PriceDataService } from '../core/price/price-data.service';
import { PriceService } from '../core/price/price.service';

/**
 * Checagem de preço (modelo do Exiled Exchange 2): item copiado → filtros editáveis → anúncios do site de trade
 * ou, para moedas, o mercado de câmbio. A janela só consulta quando o jogador aperta o atalho ou "Pesquisar".
 */
@Component({
  selector: 'app-price-check',
  imports: [TPipe, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './price-check.component.html',
  styleUrl: './price-check.component.scss',
})
export class PriceCheckComponent implements AfterViewInit, OnDestroy {
  private host = inject(ElementRef<HTMLElement>);
  private cfg = inject(ConfigService);
  private i18n = inject(I18n);
  private data = inject(PriceDataService);
  protected svc = inject(PriceService);

  protected readonly item = signal<ParsedItem | null>(null);
  protected readonly plan = signal<PricePlan | null>(null);
  protected readonly locked = signal(false);
  protected readonly listing = signal<Listing>('securable');
  protected readonly dirty = signal(false);
  protected readonly preparing = signal(false);
  protected readonly problem = signal<string | null>(null);
  protected readonly showHidden = signal(false);
  protected readonly collapsed = signal(false);
  protected readonly listingOpen = signal(false);
  protected readonly listings: Listing[] = ['securable', 'available', 'online', 'any'];
  private unsub: (() => void) | null = null;
  private ro: ResizeObserver | null = null;

  /** Filtros visíveis (os somados em pseudo-mods ficam em "Ocultos"). */
  protected readonly stats = computed(() => {
    const all = this.plan()?.stats ?? [];
    return this.showHidden() ? all : all.filter((s) => !s.hidden);
  });
  protected readonly hiddenCount = computed(() => (this.plan()?.stats ?? []).filter((s) => s.hidden).length);
  protected readonly enabledCount = computed(() => (this.plan()?.stats ?? []).filter((s) => s.enabled).length);
  protected readonly totalCount = computed(() => this.plan()?.stats.length ?? 0);

  /** Anúncios mostrados: até 20 (duas páginas), como o Exiled Exchange 2. */
  protected readonly rows = computed(() => this.svc.listings());
  protected readonly hasGemCols = computed(() => !!this.plan()?.gem);

  protected readonly rarityClass = computed(() => 'r-' + (this.plan()?.rarity || 'normal').toLowerCase());

  constructor() {
    document.body.classList.add('hud-mode');
    this.unsub = bridge.price.onShow((p) => void this.start(p.text, p.locked));
    // Aquece (dados do site, liga, câmbio) para a primeira checagem não esperar a rede.
    void this.svc.prepare();
  }

  ngAfterViewInit(): void {
    const panel = this.host.nativeElement as HTMLElement;
    this.ro = new ResizeObserver(() => {
      const el = panel.querySelector('.card') as HTMLElement | null;
      if (el) bridge.price.size(Math.ceil(el.getBoundingClientRect().height) + 8);
    });
    this.ro.observe(panel);
  }

  ngOnDestroy(): void {
    this.unsub?.();
    this.ro?.disconnect();
  }

  @HostListener('document:keydown.escape')
  protected close(): void {
    bridge.price.close();
  }

  protected cfgSeller(): boolean {
    return this.cfg.config().price.showSeller;
  }

  private async start(text: string, locked: boolean): Promise<void> {
    this.locked.set(locked);
    this.problem.set(null);
    this.showHidden.set(false);
    this.collapsed.set(false);
    this.dirty.set(false);
    this.plan.set(null);
    this.svc.reset();
    const parsed = parseItem(text);
    this.item.set(parsed);
    if (!parsed) {
      this.problem.set(this.i18n.t('price.notItem'));
      return;
    }
    this.listing.set(this.cfg.config().price.listing);
    this.svc.syncLeague();
    this.preparing.set(true);
    const err = await this.svc.prepare();
    this.preparing.set(false);
    if (err) {
      this.problem.set(err);
      return;
    }
    const plan = buildPlan(parsed, this.data, this.cfg.config().price.statRange);
    this.plan.set(plan);
    if (plan.mode === 'unsupported') {
      this.problem.set(plan.reason ?? this.i18n.t('price.unsupported'));
      return;
    }
    await this.search();
  }

  /** Executa a pesquisa com os filtros atuais. */
  protected async search(): Promise<void> {
    const plan = this.plan();
    if (!plan || this.svc.busy()) return;
    this.dirty.set(false);
    await this.svc.run(plan, this.listing());
  }

  private touch(): void {
    this.plan.update((p) => (p ? { ...p, filters: { ...p.filters }, stats: [...p.stats] } : p));
    this.dirty.set(true);
  }

  protected toggleStat(s: StatFilter): void {
    s.enabled = !s.enabled;
    this.touch();
  }

  protected setMin(s: StatFilter, v: string): void {
    s.min = v === '' ? null : Number(v);
    this.touch();
  }

  protected setMax(s: StatFilter, v: string): void {
    s.max = v === '' ? null : Number(v);
    this.touch();
  }

  protected resetRange(s: StatFilter): void {
    if (s.value === null) return;
    const r = withRange(s.value, this.cfg.config().price.statRange);
    s.min = r.min;
    s.max = r.max;
    this.touch();
  }

  protected setFilter<K extends keyof ItemFilterState>(key: K, patch: Partial<ItemFilterState[K]> | ItemFilterState[K]): void {
    this.plan.update((p) => {
      if (!p) return p;
      const cur = p.filters[key];
      const next = typeof patch === 'object' && patch !== null && typeof cur === 'object' ? { ...cur, ...patch } : patch;
      return { ...p, filters: { ...p.filters, [key]: next as ItemFilterState[K] } };
    });
    this.dirty.set(true);
  }

  /** Chip "Corrompido": alterna qualquer → sim → não. */
  protected cycleCorrupted(): void {
    const order: ItemFilterState['corrupted'][] = ['any', 'yes', 'no'];
    const cur = this.plan()?.filters.corrupted ?? 'any';
    this.setFilter('corrupted', order[(order.indexOf(cur) + 1) % 3]);
  }

  protected num(v: string): number | null {
    return v === '' ? null : Number(v);
  }

  protected setListing(l: Listing): void {
    this.listing.set(l);
    this.dirty.set(true);
  }

  /**
   * A janela nunca rouba o foco do jogo (foco roubado deixava o jogo "sem foco" e os atalhos paravam).
   * Os números mudam com a roda ou arrastando o campo; um clique simples abre para digitar.
   */
  protected wheel(ev: WheelEvent, cur: number | null, apply: (v: number) => void): void {
    ev.preventDefault();
    const step = ev.shiftKey ? 10 : cur !== null && Math.abs(cur) >= 200 ? 5 : 1;
    apply(Math.max(0, (cur ?? 0) + (ev.deltaY < 0 ? step : -step)));
  }

  /**
   * Como no Exiled Exchange 2: segurar o botão no campo e arrastar para cima/baixo muda o valor
   * (a cada 6 px um passo; Shift = de 10 em 10). Um clique simples, sem arrastar, abre o campo para digitar.
   */
  protected drag(ev: PointerEvent, cur: number | null, apply: (v: number) => void): void {
    const el = ev.currentTarget as HTMLInputElement;
    if (!el.readOnly || ev.button !== 0) return;
    ev.preventDefault();
    el.setPointerCapture(ev.pointerId);
    const startY = ev.clientY;
    const base = cur ?? 0;
    const unit = ev.shiftKey ? 10 : base >= 200 ? 5 : 1;
    let moved = false;
    let last = 0;
    const move = (e: PointerEvent): void => {
      const dy = startY - e.clientY;
      if (!moved && Math.abs(dy) < 4) return;
      moved = true;
      const steps = Math.trunc(dy / 6);
      if (steps !== last) {
        last = steps;
        apply(Math.max(0, base + steps * unit));
      }
    };
    const up = (): void => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      if (!moved) this.edit(el);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }

  protected edit(el: HTMLInputElement): void {
    el.readOnly = false;
    bridge.price.focus();
    el.focus();
    el.select();
  }

  /** Enter: termina de digitar e devolve o foco ao jogo. */
  protected done(ev: Event): void {
    const el = ev.target as HTMLInputElement;
    el.dispatchEvent(new Event('change'));
    el.readOnly = true;
    el.blur();
    bridge.price.blur();
  }

  protected leave(ev: Event): void {
    (ev.target as HTMLInputElement).readOnly = true;
  }

  protected openTrade(): void {
    const url = this.svc.tradeUrl();
    if (url) void bridge.files.openExternal(url);
  }

  protected openNinja(url: string): void {
    void bridge.files.openExternal(url);
  }

  protected statusTitle(s: 'online' | 'afk' | 'offline'): string {
    return this.i18n.t('price.status.' + s);
  }

  protected rate(n: number): string {
    return this.svc.num(n);
  }
}
