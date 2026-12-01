import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { bridge } from '../core/bridge';
import { ConfigService } from '../core/config.service';
import { I18n, TPipe } from '../core/i18n/i18n';
import {
  LiveSearchService,
  TRADE_CATEGORIES,
  TRADE_MOD_TYPES,
  type DetailedLiveRequest,
  type LiveFeedItem,
  type LiveSearchEntry,
  type LiveStatFilter,
  type LiveStatGroup,
} from '../core/live-search.service';
import type { Listing } from '../core/price/price-build';
import { PriceDataService, type TradeItemOption, type TradeStatOption } from '../core/price/price-data.service';
import { PriceService } from '../core/price/price.service';
import { IconComponent } from '../shared/icon.component';
import { SelectComponent, type SelectOption } from '../shared/select.component';

function uid(): string {
  return Math.random().toString(36).slice(2, 10);
}

function toNum(v: unknown): number | null {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/**
 * Modal rápida de busca no Mercado dentro do jogo (atalho F7 configurável):
 * lista buscas salvas com atalhos para pesquisar de novo, editar filtros inline,
 * abrir no site e comprar com teleporte em 1 clique sem sair do jogo.
 */
@Component({
  selector: 'app-trade-quick',
  imports: [TPipe, FormsModule, IconComponent, SelectComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './trade-quick.component.html',
  styleUrl: './trade-quick.component.scss',
})
export class TradeQuickComponent implements OnInit, OnDestroy {
  protected live = inject(LiveSearchService);
  protected price = inject(PriceService);
  private data = inject(PriceDataService);
  private cfg = inject(ConfigService);
  private i18n = inject(I18n);

  protected readonly hotkeyLabel = computed(() => this.cfg.config().hotkeys.tradeSearch || '');
  protected readonly searchFilter = signal('');
  protected readonly leagues = signal<{ id: string; text: string }[]>([]);
  protected readonly selectedLeague = signal('');
  protected readonly compact = signal(false);
  protected readonly dragging = signal(false);
  protected readonly resTab = signal<'std' | 'live'>('std');

  // Editor inline
  protected readonly editorOpen = signal(false);
  protected readonly editingId = signal<string | null>(null);
  protected readonly editingRaw = signal<LiveSearchEntry | null>(null);
  protected readonly edLabel = signal('');
  protected readonly edLeague = signal('');
  protected readonly edItemQuery = signal('');
  protected readonly edPickedItem = signal<TradeItemOption | null>(null);
  protected readonly edItemAc = signal(false);
  protected readonly edCategory = signal('');
  protected readonly edRarity = signal('');
  protected readonly edListing = signal<Listing>('securable');
  protected readonly edMinPrice = signal<number | null>(null);
  protected readonly edMaxPrice = signal<number | null>(null);
  protected readonly edCurrency = signal('');
  protected readonly edStatGroups = signal<LiveStatGroup[]>([{ id: uid(), mode: 'and', minCount: 1, maxCount: null, filters: [] }]);
  protected readonly edModQuery = signal('');
  protected readonly edModType = signal('');
  protected readonly edModAc = signal(false);
  protected readonly edError = signal<string | null>(null);

  private unsubShow: (() => void) | null = null;

  protected readonly filteredSearches = computed(() => {
    const q = this.searchFilter().trim().toLowerCase();
    const list = this.live.searches();
    if (!q) return list;
    return list.filter((s) => s.name.toLowerCase().includes(q) || s.league.toLowerCase().includes(q));
  });

  protected readonly itemSuggestions = computed(() => {
    if (!this.edItemAc()) return [];
    if (this.edPickedItem() && this.edItemQuery().trim() === this.edPickedItem()!.label) return [];
    return this.data.searchItems(this.edItemQuery(), 8);
  });

  protected readonly statSuggestions = computed(() => {
    if (!this.edModAc()) return [];
    const q = this.edModQuery().trim();
    if (q.length < 2) return [];
    return this.data.searchStats(q, this.edModType(), 14);
  });

  protected readonly leagueOptions = computed<SelectOption[]>(() =>
    this.leagues().map((l) => ({ value: l.id, label: l.text })),
  );
  protected readonly categoryOptions = computed<SelectOption[]>(() =>
    TRADE_CATEGORIES.map((c) => ({ value: c.value, label: c.value ? c.label : this.i18n.t(c.label) })),
  );
  protected readonly rarityOptions = computed<SelectOption[]>(() => [
    { value: '', label: this.i18n.t('price.rarityAny') },
    { value: 'unique', label: this.i18n.t('price.rarity.unique') },
    { value: 'rare', label: this.i18n.t('price.rarity.rare') },
    { value: 'magic', label: this.i18n.t('price.rarity.magic') },
    { value: 'normal', label: this.i18n.t('price.rarity.normal') },
    { value: 'nonunique', label: this.i18n.t('price.rarity.nonunique') },
  ]);
  protected readonly listingOptions = computed<SelectOption[]>(() => [
    { value: 'securable', label: this.i18n.t('price.listing.securable') },
    { value: 'available', label: this.i18n.t('price.listing.available') },
    { value: 'online', label: this.i18n.t('price.listing.online') },
    { value: 'any', label: this.i18n.t('price.listing.any') },
  ]);
  protected readonly currencyOptions = computed<SelectOption[]>(() => [
    { value: '', label: this.i18n.t('price.currency.any') },
    { value: 'exalted', label: 'Exalted' },
    { value: 'chaos', label: 'Chaos' },
    { value: 'divine', label: 'Divine' },
    { value: 'mirror', label: 'Mirror' },
  ]);
  protected readonly modTypeOptions = computed<SelectOption[]>(() =>
    TRADE_MOD_TYPES.map((m) => ({ value: m.value, label: m.value ? m.label : this.i18n.t(m.label) })),
  );
  protected readonly sortOptions = computed<SelectOption[]>(() => [
    { value: 'price_asc', label: this.i18n.t('live.sort.price_asc') },
    { value: 'price_desc', label: this.i18n.t('live.sort.price_desc') },
    { value: 'indexed_desc', label: this.i18n.t('live.sort.indexed_desc') },
  ]);
  protected readonly stdSiteUrl = computed(() => {
    const qid = this.live.stdQueryId();
    const lg = this.live.stdLeague();
    return qid && lg ? `https://www.pathofexile.com/trade2/search/poe2/${encodeURIComponent(lg)}/${encodeURIComponent(qid)}` : '';
  });

  constructor() {
    document.body.classList.add('hud-mode');
    this.unsubShow = bridge.live.onShowModal(() => {
      void this.live.reloadSearches();
      if (!this.leagues().length) void this.loadMeta();
      if (this.live.liveUnread() > 0 || (!this.live.stdItems().length && (this.live.liveItems().length || this.live.liveTabs().length))) {
        this.editorOpen.set(false);
        this.resTab.set('live');
        this.live.markLiveRead();
      }
    });
  }

  ngOnInit(): void {
    void this.loadMeta();
  }

  ngOnDestroy(): void {
    this.unsubShow?.();
  }

  private async loadMeta(): Promise<void> {
    await this.price.prepare().catch(() => null);
    await this.data.load().catch(() => null);
    const r = await bridge.price.leagues();
    if (r.ok) {
      this.leagues.set(r.data.list);
      if (!this.selectedLeague()) this.selectedLeague.set(this.price.league() || r.data.suggested || '');
    }
  }

  protected focusModal(): void {
    bridge.live.focusModal();
  }

  protected blurModal(): void {
    bridge.live.blurModal();
  }

  protected close(): void {
    bridge.live.closeModal();
  }

  protected openFullApp(searchId?: string): void {
    bridge.live.openAppSearch(searchId);
  }

  protected dragStart(ev: PointerEvent): void {
    if (ev.button !== 0) return;
    if ((ev.target as HTMLElement | null)?.closest('button, input, select, a')) return;
    (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
    this.dragging.set(true);
    bridge.live.dragStartModal();
  }

  protected dragEnd(ev: PointerEvent): void {
    if (!this.dragging()) return;
    (ev.currentTarget as HTMLElement).releasePointerCapture?.(ev.pointerId);
    this.dragging.set(false);
    bridge.live.dragEndModal();
  }

  protected resetPosition(ev: MouseEvent): void {
    if ((ev.target as HTMLElement | null)?.closest('button, input, select, a')) return;
    bridge.live.resetModalPos();
  }

  protected runSaved(s: LiveSearchEntry): void {
    this.editorOpen.set(false);
    this.resTab.set('std');
    this.blurModal();
    void this.live.runSavedStandard(s);
  }

  protected setResTab(tab: 'std' | 'live'): void {
    this.resTab.set(tab);
    if (tab === 'live') this.live.markLiveRead();
  }

  protected openSavedLive(s: LiveSearchEntry, ev: Event): void {
    ev.stopPropagation();
    if (s.queryId) this.live.openLiveSite(s.league, s.queryId);
    else void bridge.files.openExternal(s.url);
  }

  protected openStdLive(): void {
    const qid = this.live.stdQueryId();
    const lg = this.live.stdLeague();
    if (qid && lg) this.live.openLiveSite(lg, qid);
  }

  protected openNew(): void {
    this.editingId.set(null);
    this.editingRaw.set(null);
    this.edLabel.set('');
    this.edLeague.set(this.selectedLeague() || this.price.league() || this.leagues()[0]?.id || '');
    this.edItemQuery.set('');
    this.edPickedItem.set(null);
    this.edCategory.set('');
    this.edRarity.set('');
    this.edListing.set('securable');
    this.edMinPrice.set(null);
    this.edMaxPrice.set(null);
    this.edCurrency.set('');
    this.edStatGroups.set([{ id: uid(), mode: 'and', minCount: 1, maxCount: null, filters: [] }]);
    this.edModQuery.set('');
    this.edError.set(null);
    this.editorOpen.set(true);
  }

  protected editSaved(s: LiveSearchEntry, ev: Event): void {
    ev.stopPropagation();
    this.editingId.set(s.id);
    this.edError.set(null);
    if (!s.spec) {
      this.editingRaw.set(s);
      this.edLabel.set(s.name);
      this.edLeague.set(s.league);
      this.editorOpen.set(true);
      return;
    }
    this.editingRaw.set(null);
    const sp = s.spec;
    this.edLabel.set(sp.label || s.name);
    this.edLeague.set(sp.league || s.league);
    if (sp.itemLabel) {
      this.edPickedItem.set({ label: sp.itemLabel, ...(sp.name ? { name: sp.name } : {}), type: sp.type || '', unique: sp.rarity === 'unique' });
      this.edItemQuery.set(sp.itemLabel);
    } else {
      this.edPickedItem.set(null);
      this.edItemQuery.set(sp.type || sp.name || '');
    }
    this.edCategory.set(sp.category || '');
    this.edRarity.set(sp.rarity || '');
    this.edListing.set(sp.listing ?? 'securable');
    this.edMinPrice.set(sp.minPrice ?? null);
    this.edMaxPrice.set(sp.maxPrice ?? null);
    this.edCurrency.set(sp.currency ?? '');
    this.edStatGroups.set(
      sp.statGroups?.length
        ? structuredClone(sp.statGroups)
        : [{ id: uid(), mode: 'and', minCount: 1, maxCount: null, filters: [] }],
    );
    this.edModQuery.set('');
    this.editorOpen.set(true);
  }

  protected cancelEdit(): void {
    this.editorOpen.set(false);
    this.editingId.set(null);
    this.editingRaw.set(null);
    this.edError.set(null);
    this.blurModal();
  }

  protected onItemInput(val: string): void {
    this.edItemQuery.set(val);
    this.edItemAc.set(true);
    if (this.edPickedItem() && val.trim() !== this.edPickedItem()!.label) this.edPickedItem.set(null);
  }

  protected pickItem(opt: TradeItemOption): void {
    this.edPickedItem.set(opt);
    this.edItemQuery.set(opt.label);
    this.edItemAc.set(false);
    if (opt.unique) this.edRarity.set('unique');
  }

  protected onModInput(val: string): void {
    this.edModQuery.set(val);
    this.edModAc.set(val.trim().length >= 2);
  }

  protected pickStat(st: TradeStatOption): void {
    const groups = this.edStatGroups();
    const firstId = groups[0]?.id;
    const item: LiveStatFilter = {
      id: st.id,
      text: st.text,
      type: st.type,
      min: null,
      max: null,
      ...(st.options?.length ? { options: st.options, option: st.options[0].id } : {}),
    };
    this.edStatGroups.update((l) => l.map((g, i) => (g.id === firstId || i === 0 ? { ...g, filters: [...g.filters, item] } : g)));
    this.edModQuery.set('');
    this.edModAc.set(false);
  }

  protected removeStat(groupId: string, idx: number): void {
    this.edStatGroups.update((l) =>
      l.map((g) => (g.id === groupId ? { ...g, filters: g.filters.filter((_, i) => i !== idx) } : g)),
    );
  }

  protected setStatBound(groupId: string, idx: number, bound: 'min' | 'max', raw: unknown): void {
    const val = toNum(raw);
    this.edStatGroups.update((l) =>
      l.map((g) =>
        g.id === groupId ? { ...g, filters: g.filters.map((f, i) => (i === idx ? { ...f, [bound]: val } : f)) } : g,
      ),
    );
  }

  private buildReq(): DetailedLiveRequest | null {
    this.edError.set(null);
    const league = this.edLeague() || this.selectedLeague() || this.price.league();
    if (!league) {
      this.edError.set(this.i18n.t('tradeModal.needLeague'));
      return null;
    }
    const base = this.editingId() ? this.live.searches().find((s) => s.id === this.editingId())?.spec : undefined;
    const picked = this.edPickedItem();
    const typed = this.edItemQuery().trim();
    const hasStats = this.edStatGroups().some((g) => g.filters.length > 0);
    const hasPrice = this.edMinPrice() !== null || this.edMaxPrice() !== null;
    if (!picked && !typed && !this.edCategory() && !this.edRarity() && !hasStats && !hasPrice) {
      this.edError.set(this.i18n.t('tradeModal.needCriteria'));
      return null;
    }
    return {
      ...(base ?? {}),
      league,
      label: this.edLabel().trim() || undefined,
      name: picked?.name,
      type: picked ? picked.type : typed || undefined,
      itemLabel: picked?.label,
      category: this.edCategory() || undefined,
      rarity: this.edRarity() || undefined,
      listing: this.edListing(),
      minPrice: this.edMinPrice(),
      maxPrice: this.edMaxPrice(),
      currency: this.edCurrency() || undefined,
      collapse: base?.collapse ?? true,
      statGroups: this.edStatGroups(),
    };
  }

  protected saveOnly(): void {
    const raw = this.editingRaw();
    if (raw) {
      const list = this.live.searches().map((s) =>
        s.id === raw.id ? { ...s, name: this.edLabel().trim() || s.name, league: this.edLeague() || s.league } : s,
      );
      void bridge.live.saveSearches(list);
      this.live.searches.set(list);
      this.cancelEdit();
      return;
    }
    const req = this.buildReq();
    if (!req) return;
    this.live.saveSpecOnly(req, this.editingId());
    this.cancelEdit();
  }

  protected async saveAndRun(): Promise<void> {
    const raw = this.editingRaw();
    if (raw) {
      const updated: LiveSearchEntry = { ...raw, name: this.edLabel().trim() || raw.name, league: this.edLeague() || raw.league };
      const list = this.live.searches().map((s) => (s.id === raw.id ? updated : s));
      void bridge.live.saveSearches(list);
      this.live.searches.set(list);
      this.cancelEdit();
      await this.live.runSavedStandard(updated);
      return;
    }
    const req = this.buildReq();
    if (!req) return;
    const id = this.editingId();
    this.cancelEdit();
    this.resTab.set('std');
    await this.live.runStandardSearch(req, true, this.live.stdSort(), id);
  }

  protected removeSaved(id: string, ev: Event): void {
    ev.stopPropagation();
    this.live.removeSearch(id);
  }

  protected openSavedSite(s: LiveSearchEntry, ev: Event): void {
    ev.stopPropagation();
    void bridge.files.openExternal(s.url);
  }

  protected openStdSite(): void {
    const u = this.stdSiteUrl();
    if (u) void bridge.files.openExternal(u);
  }

  protected searchSummary(s: LiveSearchEntry): string {
    const parts: string[] = [s.league];
    if (s.lastTotal !== undefined) parts.push(this.i18n.t('live.hits', { n: s.lastTotal }));
    if (s.spec?.maxPrice) parts.push(`≤ ${s.spec.maxPrice} ${s.spec.currency || ''}`.trim());
    return parts.join(' · ');
  }

  protected primaryBuyLabel(it: LiveFeedItem): string {
    if (this.live.extReady()) {
      if (it.hideoutToken) return this.i18n.t('live.buyHideout');
      if (it.whisperToken) return this.i18n.t('live.buyWhisper');
    }
    return this.i18n.t('live.buySite') + ' ↗';
  }
}
