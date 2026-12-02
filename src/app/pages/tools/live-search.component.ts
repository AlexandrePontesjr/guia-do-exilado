import { ChangeDetectionStrategy, Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { bridge } from '../../core/bridge';
import { ConfigService } from '../../core/config.service';
import { I18n, TPipe } from '../../core/i18n/i18n';
import {
  LiveSearchService,
  TRADE_CATEGORIES,
  TRADE_MOD_TYPES,
  tradeSearchUrl,
  type DetailedLiveRequest,
  type LiveFeedItem,
  type LiveRange,
  type LiveSearchEntry,
  type LiveStatFilter,
  type LiveStatGroup,
  type LiveViewMode,
  type TriState,
} from '../../core/live-search.service';
import { LISTED_OPTIONS, type Listing, type ListedOption } from '../../core/price/price-build';
import { PriceDataService, type TradeItemOption, type TradeStatOption } from '../../core/price/price-data.service';
import { PriceService } from '../../core/price/price.service';
import { IconComponent } from '../../shared/icon.component';
import { SelectComponent, type SelectOption } from '../../shared/select.component';
import { UpgradePickerComponent } from '../../shared/upgrade-picker.component';

type EquipKey = 'dps' | 'pdps' | 'edps' | 'ar' | 'ev' | 'es' | 'spirit' | 'sockets';
type MiscNumKey = 'ilvl' | 'quality' | 'reqLevel' | 'gemLevel' | 'mapTier';

function emptyRange(): LiveRange {
  return { min: null, max: null };
}

function uid(): string {
  return Math.random().toString(36).slice(2, 10);
}

function toNum(v: unknown): number | null {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/**
 * Mercado (Trade 2):
 * construtor completo de buscas padrão com histórico/buscas salvas, modos de visualização
 * (padrão, compacto e compacto 2 colunas), ordenador e compra com teleporte em 1 clique.
 */
@Component({
  selector: 'app-live-search',
  imports: [TPipe, FormsModule, IconComponent, SelectComponent, UpgradePickerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './live-search.component.html',
  styleUrl: './live-search.component.scss',
})
export class LiveSearchComponent implements OnInit {
  protected live = inject(LiveSearchService);
  private data = inject(PriceDataService);
  protected price = inject(PriceService);
  private cfg = inject(ConfigService);
  private i18n = inject(I18n);

  protected readonly hotkeyLabel = computed(() => this.cfg.config().hotkeys.tradeSearch || '');
  protected readonly extHelpOpen = signal(false);
  protected readonly upgradeOpen = signal(false);
  protected readonly resultTab = signal<'std' | 'live'>('std');
  protected readonly leagues = signal<{ id: string; text: string }[]>([]);
  protected readonly suggestedLeague = signal('');
  protected readonly selectedLeague = signal('');

  protected readonly viewModes: { id: LiveViewMode; icon: string; title: string }[] = [
    { id: 'default', icon: 'viewDefault', title: 'live.view.default' },
    { id: 'compact', icon: 'viewCompact', title: 'live.view.compact' },
    { id: 'compact2', icon: 'viewGrid', title: 'live.view.compact2' },
  ];

  // Construtor de busca
  protected readonly editingId = signal<string | null>(null);
  protected readonly quickLabel = signal('');
  protected readonly itemQuery = signal('');
  protected readonly pickedItem = signal<TradeItemOption | null>(null);
  protected readonly itemAcOpen = signal(false);
  protected readonly category = signal('');
  protected readonly rarity = signal('');

  protected readonly statGroups = signal<LiveStatGroup[]>([{ id: uid(), mode: 'and', minCount: 1, maxCount: null, filters: [] }]);
  protected readonly activeGroupId = signal<string>('');
  protected readonly modQuery = signal('');
  protected readonly modTypeFilter = signal('');
  protected readonly modAcOpen = signal(false);

  protected readonly secEquipOpen = signal(false);
  protected readonly secMiscOpen = signal(false);
  protected readonly secTradeOpen = signal(true);

  protected readonly equip = signal<Record<EquipKey, LiveRange>>({
    dps: emptyRange(),
    pdps: emptyRange(),
    edps: emptyRange(),
    ar: emptyRange(),
    ev: emptyRange(),
    es: emptyRange(),
    spirit: emptyRange(),
    sockets: emptyRange(),
  });
  protected readonly miscNum = signal<Record<MiscNumKey, LiveRange>>({
    ilvl: emptyRange(),
    quality: emptyRange(),
    reqLevel: emptyRange(),
    gemLevel: emptyRange(),
    mapTier: emptyRange(),
  });
  protected readonly corrupted = signal<TriState>('any');
  protected readonly identified = signal<TriState>('any');
  protected readonly mirrored = signal<TriState>('any');
  protected readonly sanctified = signal<TriState>('any');

  protected readonly listing = signal<Listing>('securable');
  protected readonly minPrice = signal<number | null>(null);
  protected readonly maxPrice = signal<number | null>(null);
  protected readonly priceCurrency = signal('');
  protected readonly listed = signal<ListedOption>('');
  protected readonly collapse = signal(true);

  protected readonly formError = signal<string | null>(null);

  protected readonly equipFields: EquipKey[] = ['dps', 'pdps', 'edps', 'ar', 'ev', 'es', 'spirit', 'sockets'];
  protected readonly miscNumFields: { key: MiscNumKey; label: string }[] = [
    { key: 'ilvl', label: 'price.ilvl' },
    { key: 'quality', label: 'price.quality' },
    { key: 'reqLevel', label: 'price.reqLevel' },
    { key: 'gemLevel', label: 'price.gemLevel' },
    { key: 'mapTier', label: 'live.misc.mapTier' },
  ];

  protected readonly suggestions = computed(() => {
    if (!this.itemAcOpen()) return [];
    if (this.pickedItem() && this.itemQuery().trim() === this.pickedItem()!.label) return [];
    return this.data.searchItems(this.itemQuery(), 10);
  });

  protected readonly statSuggestions = computed(() => {
    if (!this.modAcOpen()) return [];
    const q = this.modQuery().trim();
    if (q.length < 2) return [];
    return this.data.searchStats(q, this.modTypeFilter(), 20);
  });

  protected readonly sortOptions = computed<SelectOption[]>(() => [
    { value: 'price_asc', label: this.i18n.t('live.sort.price_asc') },
    { value: 'price_desc', label: this.i18n.t('live.sort.price_desc') },
    { value: 'indexed_desc', label: this.i18n.t('live.sort.indexed_desc') },
  ]);

  protected readonly leagueOptions = computed<SelectOption[]>(() =>
    this.leagues().map((l) => ({ value: l.id, label: l.text })),
  );
  protected readonly topbarCurrencyValue = computed(() => this.cfg.config().price.tradeCurrency ?? '');
  protected readonly topbarMaxPrice = computed(() => this.cfg.config().price.tradeMaxPrice ?? null);
  protected readonly topbarMaxDraft = signal<number | null>(this.cfg.config().price.tradeMaxPrice ?? null);
  protected readonly topbarCurrencyOptions = computed<SelectOption[]>(() => [
    { value: '', label: this.i18n.t('live.currencyDefaultAny') },
    { value: 'exalted', label: 'Exalted' },
    { value: 'chaos', label: 'Chaos' },
    { value: 'divine', label: 'Divine' },
  ]);
  protected readonly topbarLeagueValue = computed(() =>
    this.price.autoLeague() ? '__auto__' : this.selectedLeague() || this.price.league() || '__auto__',
  );
  protected readonly topbarLeagueOptions = computed<SelectOption[]>(() => {
    const autoName = this.price.autoLeague() ? this.price.league() : this.suggestedLeague();
    const autoLabel = autoName ? this.i18n.t('live.leagueAuto', { league: autoName }) : this.i18n.t('price.leagueAuto');
    return [{ value: '__auto__', label: autoLabel }, ...this.leagues().map((l) => ({ value: l.id, label: l.text }))];
  });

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

  protected readonly listedOptions = computed<SelectOption[]>(() =>
    LISTED_OPTIONS.map((v) => ({ value: v, label: this.i18n.t('price.listed.' + (v || 'any')) })),
  );

  protected readonly triOptions = computed<SelectOption[]>(() => [
    { value: 'any', label: this.i18n.t('price.val.any') },
    { value: 'yes', label: this.i18n.t('price.val.yes') },
    { value: 'no', label: this.i18n.t('price.val.no') },
  ]);

  protected readonly modTypeOptions = computed<SelectOption[]>(() =>
    TRADE_MOD_TYPES.map((m) => ({ value: m.value, label: m.value ? m.label : this.i18n.t(m.label) })),
  );

  protected readonly groupModeOptions = computed<SelectOption[]>(() => [
    { value: 'and', label: this.i18n.t('live.modGroupType.and') },
    { value: 'count', label: this.i18n.t('live.modGroupType.count') },
    { value: 'weight', label: this.i18n.t('live.modGroupType.weight') },
    { value: 'not', label: this.i18n.t('live.modGroupType.not') },
  ]);

  protected readonly stdSiteUrl = computed(() => {
    const qid = this.live.stdQueryId();
    const lg = this.live.stdLeague();
    return qid && lg ? tradeSearchUrl(lg, qid) : '';
  });

  constructor() {
    effect(() => {
      this.topbarMaxDraft.set(this.topbarMaxPrice());
    });
    effect(() => {
      const id = this.live.pendingEditId();
      if (!id) return;
      const entry = this.live.searches().find((s) => s.id === id);
      if (entry) {
        this.editSearch(entry);
        this.live.pendingEditId.set(null);
      }
    });
    effect(() => {
      const sp = this.live.pendingSpec();
      if (!sp) return;
      this.applyDetailedSpec(sp, null, sp.label || '');
      this.live.pendingSpec.set(null);
    });
  }

  ngOnInit(): void {
    this.activeGroupId.set(this.statGroups()[0].id);
    this.priceCurrency.set(this.cfg.config().price.tradeCurrency ?? '');
    this.maxPrice.set(this.topbarMaxPrice());
    void this.loadMeta();
  }

  private async loadMeta(): Promise<void> {
    await this.price.prepare().catch(() => null);
    const r = await bridge.price.leagues();
    if (r.ok) {
      this.leagues.set(r.data.list);
      this.suggestedLeague.set(r.data.suggested || '');
      if (!this.selectedLeague()) this.selectedLeague.set(this.price.league() || r.data.suggested || '');
    }
  }

  protected async pickTopbarLeague(val: string): Promise<void> {
    const nextId = val === '__auto__' ? '' : val;
    await this.price.pickLeague(nextId);
    const effective = this.price.league() || this.suggestedLeague() || (nextId || '');
    if (!effective) return;
    this.selectedLeague.set(effective);
    if (this.live.stdQueryId()) void this.live.rerunSearch({ league: effective });
  }

  protected pickTopbarCurrency(val: '' | 'exalted' | 'chaos' | 'divine'): void {
    this.cfg.patch('price', {
      tradeCurrency: val,
      ...(val === 'exalted' || val === 'chaos' ? { coreCurrency: val } : {}),
    });
    this.priceCurrency.set(val);
    if (this.live.stdQueryId()) void this.live.rerunSearch({ currency: val, maxPrice: this.topbarMaxPrice() });
  }

  protected commitTopbarMaxPrice(raw?: unknown): void {
    const val = raw !== undefined ? toNum(raw) : this.topbarMaxDraft();
    const clean = val !== null && val > 0 ? val : null;
    this.topbarMaxDraft.set(clean);
    if (clean === this.topbarMaxPrice()) return;
    this.cfg.patch('price', { tradeMaxPrice: clean });
    this.maxPrice.set(clean);
    if (this.live.stdQueryId()) void this.live.rerunSearch({ currency: this.topbarCurrencyValue() || null, maxPrice: clean });
  }

  protected openOfficial(): void {
    void bridge.files.openExternal('https://www.pathofexile.com/trade2');
  }

  protected openStdSite(): void {
    const u = this.stdSiteUrl();
    if (u) void bridge.files.openExternal(u);
  }

  protected openStdLive(): void {
    const qid = this.live.stdQueryId();
    const lg = this.live.stdLeague();
    if (qid && lg) this.live.openLiveSite(lg, qid);
  }

  protected setResultTab(tab: 'std' | 'live'): void {
    this.resultTab.set(tab);
    if (tab === 'live') this.live.markLiveRead();
  }

  protected setViewMode(mode: LiveViewMode): void {
    this.live.updateSettings({ viewMode: mode });
  }

  protected onItemInput(val: string): void {
    this.itemQuery.set(val);
    this.itemAcOpen.set(true);
    if (this.pickedItem() && val.trim() !== this.pickedItem()!.label) {
      this.pickedItem.set(null);
    }
  }

  protected pickSuggestion(opt: TradeItemOption): void {
    this.pickedItem.set(opt);
    this.itemQuery.set(opt.label);
    this.itemAcOpen.set(false);
    if (opt.unique) this.rarity.set('unique');
  }

  protected onModInput(val: string): void {
    this.modQuery.set(val);
    this.modAcOpen.set(val.trim().length >= 2);
  }

  protected addStatGroup(): void {
    const g: LiveStatGroup = { id: uid(), mode: 'and', minCount: 1, maxCount: null, filters: [] };
    this.statGroups.update((l) => [...l, g]);
    this.activeGroupId.set(g.id);
  }

  protected removeStatGroup(groupId: string): void {
    this.statGroups.update((l) => (l.length > 1 ? l.filter((g) => g.id !== groupId) : l));
    const groups = this.statGroups();
    if (!groups.some((g) => g.id === this.activeGroupId())) {
      this.activeGroupId.set(groups[0]?.id ?? '');
    }
  }

  protected setGroupMode(groupId: string, mode: LiveStatGroup['mode']): void {
    this.statGroups.update((l) => l.map((g) => (g.id === groupId ? { ...g, mode } : g)));
  }

  protected setStatWeight(groupId: string, idx: number, raw: unknown): void {
    const val = toNum(raw);
    this.statGroups.update((l) =>
      l.map((g) =>
        g.id === groupId
          ? { ...g, filters: g.filters.map((f, i) => (i === idx ? { ...f, weight: val } : f)) }
          : g,
      ),
    );
  }

  protected applyUpgradeProfile(req: DetailedLiveRequest): void {
    this.editingId.set(null);
    this.quickLabel.set(req.label || '');
    this.pickedItem.set(null);
    this.itemQuery.set('');
    this.itemAcOpen.set(false);
    this.category.set(req.category || '');
    this.rarity.set(req.rarity || '');
    const groups = req.statGroups?.length
      ? structuredClone(req.statGroups)
      : [{ id: uid(), mode: 'and' as const, minCount: 1, maxCount: null, filters: [] }];
    this.statGroups.set(groups);
    this.activeGroupId.set(groups[groups.length - 1].id);
    this.corrupted.set(req.corrupted ?? 'any');
    if (req.maxPrice !== undefined) this.maxPrice.set(req.maxPrice);
    if (req.currency !== undefined) this.priceCurrency.set(req.currency);
    this.upgradeOpen.set(false);
    this.formError.set(null);
  }

  protected setGroupCount(groupId: string, bound: 'minCount' | 'maxCount', raw: unknown): void {
    const val = toNum(raw);
    this.statGroups.update((l) => l.map((g) => (g.id === groupId ? { ...g, [bound]: val } : g)));
  }

  protected pickStat(stat: TradeStatOption, groupId?: string): void {
    const targetId = groupId || this.activeGroupId() || this.statGroups()[0]?.id;
    const item: LiveStatFilter = {
      id: stat.id,
      text: stat.text,
      type: stat.type,
      min: null,
      max: null,
      ...(stat.options?.length ? { options: stat.options, option: stat.options[0].id } : {}),
    };
    this.statGroups.update((l) =>
      l.map((g) => (g.id === targetId ? { ...g, filters: [...g.filters, item] } : g)),
    );
    this.modQuery.set('');
    this.modAcOpen.set(false);
  }

  protected removeStatFilter(groupId: string, idx: number): void {
    this.statGroups.update((l) =>
      l.map((g) => (g.id === groupId ? { ...g, filters: g.filters.filter((_, i) => i !== idx) } : g)),
    );
  }

  protected setStatBound(groupId: string, idx: number, bound: 'min' | 'max', raw: unknown): void {
    const val = toNum(raw);
    this.statGroups.update((l) =>
      l.map((g) =>
        g.id === groupId
          ? { ...g, filters: g.filters.map((f, i) => (i === idx ? { ...f, [bound]: val } : f)) }
          : g,
      ),
    );
  }

  protected setStatOption(groupId: string, idx: number, opt: string | number): void {
    this.statGroups.update((l) =>
      l.map((g) =>
        g.id === groupId
          ? { ...g, filters: g.filters.map((f, i) => (i === idx ? { ...f, option: opt } : f)) }
          : g,
      ),
    );
  }

  protected statOptionChoices(f: LiveStatFilter): SelectOption[] {
    return (f.options ?? []).map((o) => ({ value: o.id, label: o.text }));
  }

  protected setEquip(key: EquipKey, bound: 'min' | 'max', raw: unknown): void {
    const val = toNum(raw);
    this.equip.update((e) => ({ ...e, [key]: { ...e[key], [bound]: val } }));
  }

  protected setMiscNum(key: MiscNumKey, bound: 'min' | 'max', raw: unknown): void {
    const val = toNum(raw);
    this.miscNum.update((m) => ({ ...m, [key]: { ...m[key], [bound]: val } }));
  }

  protected clearDetailedFilters(): void {
    this.editingId.set(null);
    this.quickLabel.set('');
    this.itemQuery.set('');
    this.pickedItem.set(null);
    this.itemAcOpen.set(false);
    this.category.set('');
    this.rarity.set('');
    const g: LiveStatGroup = { id: uid(), mode: 'and', minCount: 1, maxCount: null, filters: [] };
    this.statGroups.set([g]);
    this.activeGroupId.set(g.id);
    this.modQuery.set('');
    this.modAcOpen.set(false);
    this.equip.set({
      dps: emptyRange(),
      pdps: emptyRange(),
      edps: emptyRange(),
      ar: emptyRange(),
      ev: emptyRange(),
      es: emptyRange(),
      spirit: emptyRange(),
      sockets: emptyRange(),
    });
    this.miscNum.set({
      ilvl: emptyRange(),
      quality: emptyRange(),
      reqLevel: emptyRange(),
      gemLevel: emptyRange(),
      mapTier: emptyRange(),
    });
    this.corrupted.set('any');
    this.identified.set('any');
    this.mirrored.set('any');
    this.sanctified.set('any');
    this.listing.set('securable');
    this.minPrice.set(null);
    this.maxPrice.set(this.topbarMaxPrice());
    this.priceCurrency.set(this.cfg.config().price.tradeCurrency ?? '');
    this.listed.set('');
    this.collapse.set(true);
    this.formError.set(null);
  }

  protected clearAll(): void {
    this.upgradeOpen.set(false);
    this.clearDetailedFilters();
    this.live.clearStandardSearch();
  }

  protected editSearch(s: LiveSearchEntry): void {
    if (!s.spec) return;
    this.applyDetailedSpec(s.spec, s.id, s.name, s.league);
  }

  private applyDetailedSpec(sp: DetailedLiveRequest, editId: string | null, fallbackName = '', fallbackLeague = ''): void {
    this.editingId.set(editId);
    this.selectedLeague.set(sp.league || fallbackLeague || this.selectedLeague());
    this.quickLabel.set(sp.label || fallbackName);
    if (sp.itemLabel) {
      this.pickedItem.set({ label: sp.itemLabel, ...(sp.name ? { name: sp.name } : {}), type: sp.type || '', unique: sp.rarity === 'unique', ...(sp.bulkId ? { bulkId: sp.bulkId } : {}) });
      this.itemQuery.set(sp.itemLabel);
    } else {
      this.pickedItem.set(null);
      this.itemQuery.set(sp.type || sp.name || '');
    }
    this.itemAcOpen.set(false);
    this.category.set(sp.category || '');
    this.rarity.set(sp.rarity || '');
    const groups = sp.statGroups?.length
      ? structuredClone(sp.statGroups)
      : [{ id: uid(), mode: 'and' as const, minCount: 1, maxCount: null, filters: [] }];
    this.statGroups.set(groups);
    this.activeGroupId.set(groups[0].id);

    this.equip.set({
      dps: { ...(sp.dps ?? emptyRange()) },
      pdps: { ...(sp.pdps ?? emptyRange()) },
      edps: { ...(sp.edps ?? emptyRange()) },
      ar: { ...(sp.ar ?? emptyRange()) },
      ev: { ...(sp.ev ?? emptyRange()) },
      es: { ...(sp.es ?? emptyRange()) },
      spirit: { ...(sp.spirit ?? emptyRange()) },
      sockets: { ...(sp.sockets ?? emptyRange()) },
    });
    this.miscNum.set({
      ilvl: { ...(sp.ilvl ?? emptyRange()) },
      quality: { ...(sp.quality ?? emptyRange()) },
      reqLevel: { ...(sp.reqLevel ?? emptyRange()) },
      gemLevel: { ...(sp.gemLevel ?? emptyRange()) },
      mapTier: { ...(sp.mapTier ?? emptyRange()) },
    });
    this.corrupted.set(sp.corrupted ?? 'any');
    this.identified.set(sp.identified ?? 'any');
    this.mirrored.set(sp.mirrored ?? 'any');
    this.sanctified.set(sp.sanctified ?? 'any');
    this.listing.set(sp.listing ?? 'securable');
    this.minPrice.set(sp.minPrice ?? null);
    this.maxPrice.set(sp.maxPrice ?? null);
    this.priceCurrency.set(sp.currency ?? '');
    this.listed.set(sp.listed ?? '');
    this.collapse.set(sp.collapse ?? true);
    this.formError.set(null);
  }

  private buildRequest(): DetailedLiveRequest | null {
    this.formError.set(null);
    const league = this.selectedLeague() || this.price.league();
    if (!league) {
      this.formError.set(this.i18n.t('tradeModal.needLeague'));
      return null;
    }
    const picked = this.pickedItem();
    const typed = this.itemQuery().trim();
    const eq = this.equip();
    const mn = this.miscNum();
    const hasEquip = Object.values(eq).some((r) => r.min !== null || r.max !== null);
    const hasMisc =
      Object.values(mn).some((r) => r.min !== null || r.max !== null) ||
      this.corrupted() !== 'any' ||
      this.identified() !== 'any' ||
      this.mirrored() !== 'any' ||
      this.sanctified() !== 'any';
    const hasStats = this.statGroups().some((g) => g.filters.length > 0);
    const hasPrice = this.minPrice() !== null || this.maxPrice() !== null || !!this.priceCurrency();

    if (!picked && !typed && !this.category() && !this.rarity() && !hasStats && !hasEquip && !hasMisc && !hasPrice) {
      this.formError.set(this.i18n.t('tradeModal.needCriteriaFull'));
      return null;
    }

    return {
      league,
      label: this.quickLabel().trim() || undefined,
      name: picked?.name,
      type: picked ? picked.type : typed || undefined,
      itemLabel: picked?.label,
      bulkId: picked?.bulkId,
      category: this.category() || undefined,
      rarity: this.rarity() || undefined,
      listing: this.listing(),
      minPrice: this.minPrice(),
      maxPrice: this.maxPrice(),
      currency: this.priceCurrency() || undefined,
      listed: this.listed(),
      collapse: this.collapse(),
      ...eq,
      ...mn,
      corrupted: this.corrupted(),
      identified: this.identified(),
      mirrored: this.mirrored(),
      sanctified: this.sanctified(),
      statGroups: this.statGroups(),
    };
  }

  protected async runStandard(): Promise<void> {
    const req = this.buildRequest();
    if (!req) return;
    this.resultTab.set('std');
    await this.live.runStandardSearch(req, true, this.live.stdSort(), this.editingId());
  }

  protected saveOnly(): void {
    const req = this.buildRequest();
    if (!req) return;
    this.live.saveSpecOnly(req, this.editingId());
    this.clearDetailedFilters();
  }

  protected async runSavedStandard(s: LiveSearchEntry): Promise<void> {
    this.resultTab.set('std');
    const lg = this.selectedLeague();
    const cur = this.topbarCurrencyValue();
    const maxP = this.topbarMaxPrice();
    if (s.spec && ((lg && lg !== s.league) || cur || (maxP != null && maxP > 0))) {
      await this.live.runStandardSearch(
        {
          ...s.spec,
          ...(lg ? { league: lg } : {}),
          ...(cur ? { currency: cur } : {}),
          ...(maxP != null && maxP > 0 ? { maxPrice: maxP } : {}),
        },
        false,
        this.live.stdSort(),
        s.id,
      );
      return;
    }
    if (lg && lg !== s.league) {
      await this.live.runSavedStandard({ ...s, league: lg });
      return;
    }
    await this.live.runSavedStandard(s);
  }

  protected openSearch(s: LiveSearchEntry): void {
    void bridge.files.openExternal(s.url);
  }

  protected openSearchLive(s: LiveSearchEntry): void {
    if (s.queryId) this.live.openLiveSite(s.league, s.queryId);
    else void bridge.files.openExternal(s.url);
  }

  protected primaryBuyLabel(it: LiveFeedItem): string {
    if (this.live.extReady()) {
      if (it.hideoutToken) return this.i18n.t('live.buyHideout');
      if (it.whisperToken) return this.i18n.t('live.buyWhisper');
    }
    return this.i18n.t('live.buySite') + ' ↗';
  }

  protected modsSummary(it: LiveFeedItem): string {
    return it.mods.slice(0, 3).join(' · ');
  }
}
