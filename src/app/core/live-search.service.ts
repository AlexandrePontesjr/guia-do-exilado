import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { bridge, type ExtBridgeStatus, type LiveItemsEvent, type LiveTabInfo } from './bridge';
import { buildExchangeQuery, type Listing, type ListedOption } from './price/price-build';
import { PriceDataService } from './price/price-data.service';
import { cleanMarkup, toTip, type TipItem, type TradeItem, type TradeMod } from './price/price-tip';
import { PriceService } from './price/price.service';

export interface LiveSearchEntry {
  id: string;
  name: string;
  league: string;
  queryId: string;
  url: string;
  createdAt: number;
  lastRunAt?: number;
  lastTotal?: number;
  queryObj?: unknown;
  spec?: DetailedLiveRequest;
}

export interface LiveRange {
  min: number | null;
  max: number | null;
}

export type TriState = 'any' | 'yes' | 'no';

export interface LiveStatFilter {
  id: string;
  text: string;
  type: string;
  min: number | null;
  max: number | null;
  weight?: number | null;
  option?: number | string | null;
  options?: { id: number | string; text: string }[];
}

export interface LiveStatGroup {
  id: string;
  mode: 'and' | 'count' | 'not' | 'weight';
  minCount: number | null;
  maxCount: number | null;
  filters: LiveStatFilter[];
}

export interface DetailedLiveRequest {
  name?: string;
  type?: string;
  itemLabel?: string;
  bulkId?: string;
  category?: string;
  rarity?: string;
  listing: Listing;
  minPrice?: number | null;
  maxPrice?: number | null;
  currency?: string;
  listed?: ListedOption;
  collapse?: boolean;
  league: string;
  label?: string;
  ilvl?: LiveRange;
  quality?: LiveRange;
  reqLevel?: LiveRange;
  gemLevel?: LiveRange;
  mapTier?: LiveRange;
  dps?: LiveRange;
  pdps?: LiveRange;
  edps?: LiveRange;
  ar?: LiveRange;
  ev?: LiveRange;
  es?: LiveRange;
  spirit?: LiveRange;
  sockets?: LiveRange;
  corrupted?: TriState;
  identified?: TriState;
  mirrored?: TriState;
  sanctified?: TriState;
  statGroups?: LiveStatGroup[];
}

export type LiveViewMode = 'default' | 'compact' | 'compact2';
export type LiveSortMode = 'price_asc' | 'price_desc' | 'indexed_desc';
export type LiveItemSortField = 'ilvl' | 'dps' | 'price';
export interface LiveItemSort {
  field: LiveItemSortField;
  dir: 'desc' | 'asc';
}

export interface TradeModalSnapshot {
  searchId?: string | null;
  spec?: DetailedLiveRequest | null;
  items?: LiveFeedItem[];
  total?: number;
  queryId?: string;
  league?: string;
  ids?: string[];
  sort?: LiveSortMode;
  activeName?: string;
  raw?: { league: string; queryObj: unknown; name: string; searchId?: string } | null;
}

function itemSortValue(it: LiveFeedItem, field: LiveItemSortField): number | null {
  if (field === 'ilvl') return it.ilvl;
  if (field === 'dps') return it.dps;
  return it.amount > 0 ? (it.div ?? it.amount) : null;
}

function sortFeedList(list: LiveFeedItem[], sort: LiveItemSort | null): LiveFeedItem[] {
  if (!sort) return list;
  const { field, dir } = sort;
  return [...list].sort((a, b) => {
    const va = itemSortValue(a, field);
    const vb = itemSortValue(b, field);
    if (va === null && vb === null) return 0;
    if (va === null) return 1;
    if (vb === null) return -1;
    return dir === 'desc' ? vb - va : va - vb;
  });
}

export const TRADE_CATEGORIES: { value: string; label: string }[] = [
  { value: '', label: 'live.categoryAny' },
  { value: 'accessory.ring', label: 'Ring' },
  { value: 'accessory.amulet', label: 'Amulet' },
  { value: 'accessory.belt', label: 'Belt' },
  { value: 'armour.helmet', label: 'Helmet' },
  { value: 'armour.chest', label: 'Body Armour' },
  { value: 'armour.gloves', label: 'Gloves' },
  { value: 'armour.boots', label: 'Boots' },
  { value: 'armour.shield', label: 'Shield' },
  { value: 'armour.buckler', label: 'Buckler' },
  { value: 'armour.focus', label: 'Focus' },
  { value: 'armour.quiver', label: 'Quiver' },
  { value: 'weapon.bow', label: 'Bow' },
  { value: 'weapon.crossbow', label: 'Crossbow' },
  { value: 'weapon.wand', label: 'Wand' },
  { value: 'weapon.staff', label: 'Staff' },
  { value: 'weapon.sceptre', label: 'Sceptre' },
  { value: 'weapon.warstaff', label: 'Quarterstaff' },
  { value: 'weapon.spear', label: 'Spear' },
  { value: 'weapon.flail', label: 'Flail' },
  { value: 'weapon.dagger', label: 'Dagger' },
  { value: 'weapon.claw', label: 'Claw' },
  { value: 'weapon.onesword', label: 'One Hand Sword' },
  { value: 'weapon.twosword', label: 'Two Hand Sword' },
  { value: 'weapon.oneaxe', label: 'One Hand Axe' },
  { value: 'weapon.twoaxe', label: 'Two Hand Axe' },
  { value: 'weapon.onemace', label: 'One Hand Mace' },
  { value: 'weapon.twomace', label: 'Two Hand Mace' },
  { value: 'weapon.talisman', label: 'Talisman' },
  { value: 'jewel', label: 'Jewel' },
  { value: 'flask.life', label: 'Life Flask' },
  { value: 'flask.mana', label: 'Mana Flask' },
  { value: 'flask.charm', label: 'Charm' },
  { value: 'map.waystone', label: 'Waystone' },
  { value: 'map.tablet', label: 'Tablet' },
  { value: 'sanctum.relic', label: 'Relic' },
  { value: 'gem.activegem', label: 'Skill Gem' },
  { value: 'gem.supportgem', label: 'Support Gem' },
  { value: 'gem.metagem', label: 'Meta Gem' },
];

export const TRADE_MOD_TYPES: { value: string; label: string }[] = [
  { value: '', label: 'live.modType.all' },
  { value: 'pseudo', label: 'Pseudo' },
  { value: 'explicit', label: 'Explicit' },
  { value: 'implicit', label: 'Implicit' },
  { value: 'enchant', label: 'Enchant' },
  { value: 'rune', label: 'Rune' },
  { value: 'fractured', label: 'Fractured' },
  { value: 'desecrated', label: 'Desecrated' },
  { value: 'crafted', label: 'Crafted' },
];

export function buildDetailedTradeQuery(req: DetailedLiveRequest, sort: LiveSortMode = 'price_asc'): { query: unknown; sort: Record<string, 'asc' | 'desc'> } {
  const filters: Record<string, { filters: Record<string, unknown> }> = {};
  const set = (group: string, key: string, value: unknown) => {
    (filters[group] ??= { filters: {} }).filters[key] = value;
  };
  const setRange = (group: string, key: string, r?: LiveRange) => {
    if (!r) return;
    const out: Record<string, number> = {};
    if (r.min !== null && r.min !== undefined && !Number.isNaN(r.min)) out['min'] = r.min;
    if (r.max !== null && r.max !== undefined && !Number.isNaN(r.max)) out['max'] = r.max;
    if (Object.keys(out).length) set(group, key, out);
  };
  const setTri = (group: string, key: string, v?: TriState) => {
    if (v === 'yes' || v === 'no') set(group, key, { option: v === 'yes' ? 'true' : 'false' });
  };

  const query: Record<string, unknown> = { status: { option: req.listing }, filters };
  if (req.name?.trim()) query['name'] = req.name.trim();
  if (req.type?.trim()) query['type'] = req.type.trim();

  if (req.category) set('type_filters', 'category', { option: req.category });
  if (req.rarity) set('type_filters', 'rarity', { option: req.rarity });
  setRange('type_filters', 'ilvl', req.ilvl);
  setRange('type_filters', 'quality', req.quality);

  setRange('equipment_filters', 'dps', req.dps);
  setRange('equipment_filters', 'pdps', req.pdps);
  setRange('equipment_filters', 'edps', req.edps);
  setRange('equipment_filters', 'ar', req.ar);
  setRange('equipment_filters', 'ev', req.ev);
  setRange('equipment_filters', 'es', req.es);
  setRange('equipment_filters', 'spirit', req.spirit);
  setRange('equipment_filters', 'rune_sockets', req.sockets);

  setRange('req_filters', 'lvl', req.reqLevel);
  setRange('misc_filters', 'gem_level', req.gemLevel);
  setRange('map_filters', 'map_tier', req.mapTier);
  setTri('misc_filters', 'corrupted', req.corrupted);
  setTri('misc_filters', 'identified', req.identified);
  setTri('misc_filters', 'mirrored', req.mirrored);
  setTri('misc_filters', 'sanctified', req.sanctified);

  const priceFilter: Record<string, unknown> = {};
  if (req.minPrice != null && req.minPrice > 0) priceFilter['min'] = req.minPrice;
  if (req.maxPrice != null && req.maxPrice > 0) priceFilter['max'] = req.maxPrice;
  if (req.currency) priceFilter['option'] = req.currency;
  if (Object.keys(priceFilter).length) set('trade_filters', 'price', priceFilter);
  if (req.listed) set('trade_filters', 'indexed', { option: req.listed });
  if (req.collapse !== undefined) set('trade_filters', 'collapse', { option: req.collapse ? 'true' : 'false' });

  const stats: unknown[] = [];
  for (const g of req.statGroups ?? []) {
    const flt = g.filters
      .filter((f) => f.id)
      .map((f) => {
        const val: Record<string, number | string> = {};
        if (f.option !== undefined && f.option !== null && f.option !== '') val['option'] = f.option;
        if (f.min !== null && f.min !== undefined && !Number.isNaN(f.min)) val['min'] = f.min;
        if (f.max !== null && f.max !== undefined && !Number.isNaN(f.max)) val['max'] = f.max;
        if (g.mode === 'weight') val['weight'] = f.weight ?? 1;
        return { id: f.id, value: val, disabled: false };
      });
    if (!flt.length) continue;
    const grp: Record<string, unknown> = { type: g.mode, filters: flt };
    if (g.mode === 'count') {
      const cnt: Record<string, number> = {};
      if (g.minCount != null && g.minCount > 0) cnt['min'] = g.minCount;
      if (g.maxCount != null && g.maxCount > 0) cnt['max'] = g.maxCount;
      grp['value'] = Object.keys(cnt).length ? cnt : { min: 1 };
    } else if (g.mode === 'weight') {
      grp['value'] = { min: g.minCount ?? 1 };
    }
    stats.push(grp);
  }
  query['stats'] = stats.length ? stats : [{ type: 'and', filters: [] }];
  const sortObj: Record<string, 'asc' | 'desc'> =
    sort === 'indexed_desc' ? { indexed: 'desc' } : sort === 'price_desc' ? { price: 'desc' } : { price: 'asc' };
  return { query, sort: sortObj };
}

export interface LiveSearchSettings {
  focusGameOnBuy: boolean;
  viewMode: LiveViewMode;
  liveSound: boolean;
}

export interface LiveFeedItem {
  uid: string;
  searchId: string;
  searchName: string;
  league: string;
  queryId: string;
  url: string;
  listingId: string;
  itemName: string;
  baseType: string;
  rarity: 'normal' | 'magic' | 'rare' | 'unique' | 'currency' | 'gem';
  icon: string;
  ilvl: number | null;
  corrupted: boolean;
  mirrored: boolean;
  dps: number | null;
  amount: number;
  currency: string;
  currencyText: string;
  currencyImage: string;
  div: number | null;
  instant: boolean;
  hideoutToken: string;
  whisperToken: string;
  whisperText: string;
  account: string;
  ign: string;
  status: 'online' | 'afk' | 'offline';
  indexed: string;
  mods: string[];
  tip: TipItem | null;
  receivedAt: number;
  buying?: boolean;
  bought?: 'hideout' | 'whisper' | 'copied' | null;
  buyError?: string | null;
}

interface RawExchangeResult {
  id?: string;
  listing: {
    indexed: string;
    offers: { exchange: { currency: string; amount: number }; item: { amount: number; stock: number } }[];
    account: { name: string; lastCharacterName?: string; online?: { status?: string } | null };
    whisper?: string;
  };
}

interface RawLiveListing {
  id: string;
  listing: {
    indexed: string;
    price?: { amount: number; currency: string };
    fee?: number;
    whisper?: string;
    whisper_token?: string;
    hideout_token?: string;
    account: { name: string; lastCharacterName?: string; online?: { status?: string } | null };
  };
  item: TradeItem;
}

const SETTINGS_KEY = 'gde.trade-settings.v1';
const LEGACY_KEY = 'gde.live-search.v1';

function uid(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function tradeSearchUrl(league: string, queryId: string): string {
  return `https://www.pathofexile.com/trade2/search/poe2/${encodeURIComponent(league)}/${encodeURIComponent(queryId)}`;
}

export function tradeLiveUrl(league: string, queryId: string): string {
  return `${tradeSearchUrl(league, queryId)}/live`;
}

function rarityOf(it: TradeItem): LiveFeedItem['rarity'] {
  const r = String(it.rarity ?? '').toLowerCase();
  if (r === 'magic' || r === 'rare' || r === 'unique' || r === 'gem' || r === 'currency') return r;
  switch (it.frameType) {
    case 1:
      return 'magic';
    case 2:
      return 'rare';
    case 3:
      return 'unique';
    case 4:
      return 'gem';
    case 5:
      return 'currency';
    default:
      return 'normal';
  }
}

function modTexts(list: TradeMod[] | undefined): string[] {
  return (list ?? [])
    .map((m) => cleanMarkup(typeof m === 'string' ? m : String(m.description ?? m.text ?? '')))
    .filter(Boolean);
}

function sanitizeEntries(raw: unknown): LiveSearchEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: LiveSearchEntry[] = [];
  for (const x of raw) {
    if (!x || typeof x !== 'object') continue;
    const e = x as Partial<LiveSearchEntry>;
    if (!e.id || !e.league) continue;
    out.push({
      id: String(e.id),
      name: String(e.name || e.queryId || 'Busca'),
      league: String(e.league),
      queryId: String(e.queryId || ''),
      url: String(e.url || (e.queryId ? tradeSearchUrl(String(e.league), String(e.queryId)) : 'https://www.pathofexile.com/trade2')),
      createdAt: Number(e.createdAt) || Date.now(),
      ...(e.lastRunAt ? { lastRunAt: Number(e.lastRunAt) } : {}),
      ...(e.lastTotal !== undefined ? { lastTotal: Number(e.lastTotal) } : {}),
      ...(e.queryObj ? { queryObj: e.queryObj } : {}),
      ...(e.spec ? { spec: e.spec } : {}),
    });
  }
  return out;
}

export function defaultLabelOf(req: DetailedLiveRequest, fallback = 'Busca'): string {
  const statHint = req.statGroups?.flatMap((g) => g.filters).slice(0, 1).map((f) => f.text)[0];
  return req.label?.trim() || [req.name, req.type, req.category, statHint].filter(Boolean).join(' · ') || fallback;
}

/**
 * Busca padrão no Mercado (Trade 2), compartilhada entre a aba Ferramentas → Mercado e a modal F7 no jogo:
 * - Com a extensão Chrome/Edge conectada: executa buscas autenticadas e teleporte direto ao hideout (`hideout_token`).
 * - Sem extensão: executa buscas na API pública com cópia de whisper ou abertura no site oficial.
 */
@Injectable({ providedIn: 'root' })
export class LiveSearchService {
  private data = inject(PriceDataService);
  private price = inject(PriceService);

  readonly searches = signal<LiveSearchEntry[]>([]);
  readonly settings = signal<LiveSearchSettings>(this.loadSettings());
  readonly extStatus = signal<ExtBridgeStatus>({ connected: false, loggedIn: false, port: 0 });
  readonly extReady = computed(() => this.extStatus().connected && this.extStatus().loggedIn);
  readonly pendingEditId = signal<string | null>(null);
  readonly pendingSpec = signal<DetailedLiveRequest | null>(null);

  // Feed espelhado das abas /live abertas no navegador
  readonly liveTabs = signal<LiveTabInfo[]>([]);
  readonly liveItems = signal<LiveFeedItem[]>([]);
  readonly liveUnread = signal(0);

  // Estado da busca padrão ativa
  readonly stdBusy = signal(false);
  readonly stdError = signal<string | null>(null);
  readonly stdItems = signal<LiveFeedItem[]>([]);
  readonly stdTotal = signal(0);
  readonly stdQueryId = signal('');
  readonly stdLeague = signal('');
  readonly stdIds = signal<string[]>([]);
  readonly stdSort = signal<LiveSortMode>('price_asc');
  readonly itemSort = signal<LiveItemSort | null>(null);
  readonly sortedStdItems = computed(() => sortFeedList(this.stdItems(), this.itemSort()));
  readonly sortedLiveItems = computed(() => sortFeedList(this.liveItems(), this.itemSort()));
  readonly activeSearchId = signal<string | null>(null);
  readonly activeSearchName = signal('');
  readonly stdHasMore = computed(() => this.stdItems().length < this.stdIds().length);

  private lastStdReq: DetailedLiveRequest | null = null;
  private lastStdRaw: { league: string; queryObj: unknown; name: string; searchId?: string } | null = null;
  private searchesReady = false;
  private liveSeen = new Set<string>();
  private audioCtx: AudioContext | null = null;

  constructor() {
    effect(() => {
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings()));
      } catch {
        /* sem espaço */
      }
    });

    bridge.live.onExtStatus((st) => this.extStatus.set(st));
    bridge.live.onLiveTabs((tabs) => this.liveTabs.set(Array.isArray(tabs) ? tabs : []));
    bridge.live.onLiveItems((ev) => void this.ingestLiveItems(ev));
    bridge.live.onSearchesChanged((raw) => {
      this.searches.set(sanitizeEntries(raw));
    });

    bridge.live.onAddFromPrice((p) => {
      if (!p?.league || !p?.queryId) return;
      this.addSearch({ league: p.league, queryId: p.queryId, name: p.name || p.queryId, queryObj: p.queryObj });
    });

    void this.init();
  }

  private async init(): Promise<void> {
    const stored = sanitizeEntries(await bridge.live.listSearches().catch(() => []));
    if (stored.length) {
      this.searches.set(stored);
    } else {
      // Migra buscas antigas salvas no localStorage antes da store compartilhada.
      try {
        const legacy = JSON.parse(localStorage.getItem(LEGACY_KEY) || 'null') as { searches?: unknown; settings?: Partial<LiveSearchSettings> } | null;
        const migrated = sanitizeEntries(legacy?.searches);
        if (migrated.length) {
          this.searches.set(migrated);
          void bridge.live.saveSearches(migrated);
        }
        if (legacy?.settings) {
          this.settings.update((s) => ({
            ...s,
            focusGameOnBuy: legacy.settings?.focusGameOnBuy ?? s.focusGameOnBuy,
            viewMode: legacy.settings?.viewMode ?? s.viewMode,
            liveSound: legacy.settings?.liveSound ?? s.liveSound,
          }));
        }
      } catch {
        /* ignora */
      }
    }
    this.searchesReady = true;

    if (bridge.isElectron) {
      this.extStatus.set(await bridge.live.extStatus());
      this.liveTabs.set(await bridge.live.liveTabs().catch(() => []));
    }
  }

  private loadSettings(): LiveSearchSettings {
    const def: LiveSearchSettings = { focusGameOnBuy: true, viewMode: 'default', liveSound: true };
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw) as Partial<LiveSearchSettings>;
      return { ...def, ...parsed };
    } catch {
      return def;
    }
  }

  private commitSearches(next: LiveSearchEntry[]): void {
    this.searches.set(next);
    if (this.searchesReady || bridge.isElectron) {
      void bridge.live.saveSearches(next);
    }
  }

  async reloadSearches(): Promise<void> {
    const fresh = sanitizeEntries(await bridge.live.listSearches().catch(() => []));
    this.searches.set(fresh);
  }

  updateSettings(patch: Partial<LiveSearchSettings>): void {
    this.settings.update((s) => ({ ...s, ...patch }));
  }

  async openExtensionFolder(): Promise<void> {
    await bridge.live.openExtFolder();
  }

  /** Executa uma busca padrão e mostra os resultados com opção de teleporte. */
  async runStandardSearch(
    req: DetailedLiveRequest,
    saveEntry = true,
    sort: LiveSortMode = this.stdSort(),
    replaceId?: string | null,
  ): Promise<{ ok: true; entry?: LiveSearchEntry } | { ok: false; error: string }> {
    this.stdSort.set(sort);
    this.itemSort.set(null);
    this.lastStdReq = structuredClone(req);
    this.lastStdRaw = null;
    const payload = buildDetailedTradeQuery(req, sort);
    const label = defaultLabelOf(req);
    this.activeSearchName.set(label);
    if (replaceId) this.activeSearchId.set(replaceId);

    this.stdBusy.set(true);
    this.stdError.set(null);
    this.stdItems.set([]);
    this.stdTotal.set(0);
    this.stdIds.set([]);
    this.stdQueryId.set('');
    this.stdLeague.set(req.league);
    try {
      await this.data.load().catch(() => null);
      await this.price.prepare().catch(() => null);
      const wantEntry = req.bulkId
        ? this.data.currency(req.bulkId)
        : !req.category && !req.name && !req.statGroups?.some((g) => g.filters.length) && req.type
          ? this.data.currency(req.type)
          : undefined;
      if (wantEntry) {
        const have = [req.currency, this.price.core(), 'divine', 'chaos', 'exalted'].filter(
          (h, i, a): h is string => !!h && a.indexOf(h) === i && h !== wantEntry.id,
        );
        const exQuery = buildExchangeQuery(wantEntry.id, have, req.listing);
        const r = await bridge.price.exchange(req.league, exQuery);
        if (!r.ok) {
          this.stdError.set(r.error);
          return { ok: false, error: r.error };
        }
        this.stdTotal.set(r.data.total);
        this.stdQueryId.set(r.data.id);
        this.stdIds.set([]);
        const rows = this.mapExchangeListings(r.data.result as RawExchangeResult[], wantEntry, req.league, r.data.id, label, sort, req.maxPrice);
        this.stdItems.set(rows);
        let entry: LiveSearchEntry | undefined;
        if (saveEntry) {
          entry = this.saveSpec({ ...req, bulkId: wantEntry.id }, r.data.id, exQuery, replaceId, r.data.total);
          this.activeSearchId.set(entry.id);
          this.activeSearchName.set(entry.name);
        } else if (replaceId) {
          this.stampRun(replaceId, r.data.id, r.data.total);
        }
        return { ok: true, entry };
      }

      const r = await bridge.live.search(req.league, payload);
      if (!r.ok) {
        this.stdError.set(r.error);
        return { ok: false, error: r.error };
      }
      this.stdTotal.set(r.data.total);
      this.stdQueryId.set(r.data.id);
      this.stdIds.set(r.data.result || []);
      const rows = await this.mapListings(r.data.items as RawLiveListing[], 'std', label, req.league, r.data.id);
      this.stdItems.set(rows);
      let entry: LiveSearchEntry | undefined;
      if (saveEntry) {
        entry = this.saveSpec(req, r.data.id, payload, replaceId, r.data.total);
        this.activeSearchId.set(entry.id);
        this.activeSearchName.set(entry.name);
      } else if (replaceId) {
        this.stampRun(replaceId, r.data.id, r.data.total);
      }
      return { ok: true, entry };
    } finally {
      this.stdBusy.set(false);
    }
  }

  /** Salva ou atualiza os filtros de uma busca sem disparar pesquisa imediata. */
  saveSpecOnly(req: DetailedLiveRequest, replaceId?: string | null): LiveSearchEntry {
    const payload = buildDetailedTradeQuery(req, this.stdSort());
    const existing = replaceId ? this.searches().find((s) => s.id === replaceId) : undefined;
    return this.saveSpec(req, existing?.queryId || '', payload, replaceId, existing?.lastTotal);
  }

  async changeStandardSort(sort: LiveSortMode): Promise<void> {
    this.stdSort.set(sort);
    this.itemSort.set(null);
    if (this.lastStdReq) {
      await this.runStandardSearch(this.lastStdReq, false, sort, this.activeSearchId());
      return;
    }
    if (this.lastStdRaw) {
      const q = (this.lastStdRaw.queryObj as { query?: unknown })?.query ?? this.lastStdRaw.queryObj;
      const sortObj: Record<string, 'asc' | 'desc'> =
        sort === 'indexed_desc' ? { indexed: 'desc' } : sort === 'price_desc' ? { price: 'desc' } : { price: 'asc' };
      await this.runRawStandard(this.lastStdRaw.league, { query: q, sort: sortObj }, this.lastStdRaw.name, this.lastStdRaw.searchId);
    }
  }

  toggleItemSort(field: LiveItemSortField): void {
    this.itemSort.update((cur) =>
      cur?.field === field ? { field, dir: cur.dir === 'desc' ? 'asc' : 'desc' } : { field, dir: 'desc' },
    );
  }

  clearItemSort(): void {
    this.itemSort.set(null);
  }

  clearStandardSearch(): void {
    this.stdBusy.set(false);
    this.stdError.set(null);
    this.stdItems.set([]);
    this.stdTotal.set(0);
    this.stdIds.set([]);
    this.stdQueryId.set('');
    this.stdLeague.set('');
    this.activeSearchId.set(null);
    this.activeSearchName.set('');
    this.itemSort.set(null);
    this.lastStdReq = null;
    this.lastStdRaw = null;
  }

  exportSnapshot(searchId?: string | null): TradeModalSnapshot {
    return {
      searchId: searchId ?? this.activeSearchId(),
      spec: this.lastStdReq ? structuredClone(this.lastStdReq) : null,
      items: this.stdItems(),
      total: this.stdTotal(),
      queryId: this.stdQueryId(),
      league: this.stdLeague(),
      ids: this.stdIds(),
      sort: this.stdSort(),
      activeName: this.activeSearchName(),
      raw: this.lastStdRaw ? structuredClone(this.lastStdRaw) : null,
    };
  }

  importModalSnapshot(snap: TradeModalSnapshot): void {
    if (snap.spec) {
      const spec = structuredClone(snap.spec);
      this.pendingSpec.set(spec);
      this.lastStdReq = structuredClone(spec);
      this.lastStdRaw = null;
    } else if (snap.searchId) {
      this.pendingEditId.set(snap.searchId);
    }
    if (snap.items?.length || snap.queryId) {
      this.stdError.set(null);
      this.itemSort.set(null);
      this.stdItems.set(snap.items ?? []);
      this.stdTotal.set(snap.total ?? 0);
      this.stdQueryId.set(snap.queryId ?? '');
      this.stdLeague.set(snap.league ?? '');
      this.stdIds.set(snap.ids ?? []);
      if (snap.sort) this.stdSort.set(snap.sort);
      this.activeSearchId.set(snap.searchId ?? null);
      this.activeSearchName.set(snap.activeName ?? (snap.spec ? defaultLabelOf(snap.spec) : ''));
      if (!snap.spec && snap.raw) this.lastStdRaw = structuredClone(snap.raw);
    }
  }

  async rerunSearch(patch: { league?: string; currency?: string | null; maxPrice?: number | null }): Promise<void> {
    if (this.lastStdReq) {
      const next: DetailedLiveRequest = {
        ...this.lastStdReq,
        ...(patch.league ? { league: patch.league.trim() } : {}),
        ...(patch.currency !== undefined ? { currency: patch.currency || undefined } : {}),
        ...(patch.maxPrice !== undefined ? { maxPrice: patch.maxPrice } : {}),
      };
      await this.runStandardSearch(next, false, this.stdSort(), this.activeSearchId());
      return;
    }
    if (this.lastStdRaw && patch.league?.trim()) {
      await this.runRawStandard(patch.league.trim(), this.lastStdRaw.queryObj, this.lastStdRaw.name, this.lastStdRaw.searchId);
    }
  }

  private async runRawStandard(league: string, payload: unknown, name: string, searchId?: string): Promise<boolean> {
    this.itemSort.set(null);
    this.stdBusy.set(true);
    this.stdError.set(null);
    this.stdItems.set([]);
    this.stdTotal.set(0);
    this.stdIds.set([]);
    this.stdQueryId.set('');
    this.stdLeague.set(league);
    this.activeSearchId.set(searchId ?? null);
    this.activeSearchName.set(name);
    try {
      await this.data.load().catch(() => null);
      await this.price.prepare().catch(() => null);
      const r = await bridge.live.search(league, payload);
      if (!r.ok) {
        this.stdError.set(r.error);
        return false;
      }
      this.stdTotal.set(r.data.total);
      this.stdQueryId.set(r.data.id);
      this.stdIds.set(r.data.result || []);
      this.stdItems.set(await this.mapListings(r.data.items as RawLiveListing[], searchId || 'std', name, league, r.data.id));
      if (searchId) this.stampRun(searchId, r.data.id, r.data.total);
      return true;
    } finally {
      this.stdBusy.set(false);
    }
  }

  async runSavedStandard(s: LiveSearchEntry): Promise<boolean> {
    this.activeSearchId.set(s.id);
    this.activeSearchName.set(s.name);
    if (s.spec) {
      const res = await this.runStandardSearch(s.spec, false, this.stdSort(), s.id);
      return res.ok;
    }
    if (!s.queryObj) return false;
    this.lastStdReq = null;
    this.lastStdRaw = { league: s.league, queryObj: s.queryObj, name: s.name, searchId: s.id };
    const q = (s.queryObj as { query?: unknown })?.query ?? s.queryObj;
    const sort = this.stdSort();
    const sortObj: Record<string, 'asc' | 'desc'> =
      sort === 'indexed_desc' ? { indexed: 'desc' } : sort === 'price_desc' ? { price: 'desc' } : { price: 'asc' };
    return this.runRawStandard(s.league, { query: q, sort: sortObj }, s.name, s.id);
  }

  async loadMoreStandard(): Promise<void> {
    if (this.stdBusy() || !this.stdHasMore()) return;
    const loaded = this.stdItems().length;
    const nextIds = this.stdIds().slice(loaded, loaded + 10);
    if (!nextIds.length) return;
    this.stdBusy.set(true);
    try {
      const r = await bridge.live.fetchMore(nextIds, this.stdQueryId());
      if (!r.ok) {
        this.stdError.set(r.error);
        return;
      }
      const more = await this.mapListings(r.data as RawLiveListing[], this.activeSearchId() || 'std', this.activeSearchName(), this.stdLeague(), this.stdQueryId());
      this.stdItems.update((l) => [...l, ...more]);
    } finally {
      this.stdBusy.set(false);
    }
  }

  private stampRun(id: string, queryId: string, total: number): void {
    const now = Date.now();
    this.commitSearches(
      this.searches().map((s) =>
        s.id === id
          ? {
              ...s,
              queryId: queryId || s.queryId,
              url: queryId ? tradeSearchUrl(s.league, queryId) : s.url,
              lastRunAt: now,
              lastTotal: total,
            }
          : s,
      ),
    );
  }

  private saveSpec(req: DetailedLiveRequest, queryId: string, payload: unknown, replaceId?: string | null, lastTotal?: number): LiveSearchEntry {
    const label = defaultLabelOf(req, queryId.slice(0, 14) || 'Busca');
    const snapSpec = structuredClone(req);
    const now = Date.now();

    if (replaceId) {
      const prev = this.searches().find((s) => s.id === replaceId);
      if (prev) {
        const updated: LiveSearchEntry = {
          ...prev,
          name: label,
          league: req.league,
          queryId: queryId || prev.queryId,
          url: queryId ? tradeSearchUrl(req.league, queryId) : prev.url,
          queryObj: payload,
          spec: snapSpec,
          ...(lastTotal !== undefined ? { lastRunAt: now, lastTotal } : {}),
        };
        this.commitSearches(this.searches().map((s) => (s.id === prev.id ? updated : s)));
        return updated;
      }
    }
    return this.addSearch({ league: req.league, queryId, name: label, queryObj: payload, spec: snapSpec, lastTotal })!;
  }

  addSearch({
    league,
    queryId,
    name,
    queryObj,
    spec,
    lastTotal,
  }: {
    league: string;
    queryId: string;
    name?: string;
    queryObj?: unknown;
    spec?: DetailedLiveRequest;
    lastTotal?: number;
  }): LiveSearchEntry | null {
    const lg = league.trim();
    const qid = queryId.trim();
    if (!lg || (!qid && !spec && !queryObj)) return null;
    const existing = qid ? this.searches().find((s) => s.league === lg && s.queryId === qid) : undefined;
    if (existing) {
      if (name?.trim() || spec || queryObj) {
        this.commitSearches(
          this.searches().map((s) =>
            s.id === existing.id
              ? { ...s, name: name?.trim() || s.name, ...(spec ? { spec } : {}), ...(queryObj ? { queryObj } : {}) }
              : s,
          ),
        );
      }
      return existing;
    }
    const label = name?.trim() || `${qid.slice(0, 14) || 'Busca'} (${lg})`;
    const now = Date.now();
    const entry: LiveSearchEntry = {
      id: uid(),
      name: label,
      league: lg,
      queryId: qid,
      url: qid ? tradeSearchUrl(lg, qid) : 'https://www.pathofexile.com/trade2',
      createdAt: now,
      ...(lastTotal !== undefined ? { lastRunAt: now, lastTotal } : {}),
      ...(queryObj ? { queryObj } : {}),
      ...(spec ? { spec } : {}),
    };
    this.commitSearches([entry, ...this.searches()]);
    return entry;
  }

  removeSearch(id: string): void {
    this.commitSearches(this.searches().filter((x) => x.id !== id));
    if (this.activeSearchId() === id) this.activeSearchId.set(null);
  }

  clearLiveFeed(): void {
    this.liveItems.set([]);
    this.liveUnread.set(0);
    this.liveSeen.clear();
  }

  markLiveRead(): void {
    this.liveUnread.set(0);
  }

  openLiveSite(league: string, queryId: string): void {
    if (!league || !queryId) return;
    void bridge.files.openExternal(tradeLiveUrl(league, queryId));
  }

  private async ingestLiveItems(ev: LiveItemsEvent): Promise<void> {
    if (!ev || !Array.isArray(ev.items) || !ev.items.length) return;
    const rawList = (ev.items as RawLiveListing[]).filter((r) => {
      if (!r?.id) return false;
      const key = `${ev.queryId}:${r.id}`;
      if (this.liveSeen.has(key)) return false;
      this.liveSeen.add(key);
      return true;
    });
    if (!rawList.length) return;
    if (this.liveSeen.size > 500) {
      this.liveSeen = new Set([...this.liveSeen].slice(-250));
    }

    await this.data.load().catch(() => null);
    const saved = this.searches().find((s) => s.queryId === ev.queryId && (!ev.league || s.league === ev.league));
    const label = saved?.name || ev.title || ev.queryId || 'Live Search';
    const mapped = await this.mapListings(rawList, saved?.id || 'live', label, ev.league, ev.queryId);
    if (!mapped.length) return;

    this.liveItems.update((cur) => [...mapped, ...cur].slice(0, 60));
    this.liveUnread.update((n) => n + mapped.length);
    if (this.settings().liveSound) this.playLiveChime();
  }

  /** Toque curto e discreto só na janela principal (evita som duplicado na modal F7). */
  private playLiveChime(): void {
    if (/trade-quick/i.test(location.hash + location.pathname)) return;
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      this.audioCtx ??= new Ctx();
      if (this.audioCtx.state === 'suspended') void this.audioCtx.resume();
      const now = this.audioCtx.currentTime;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(740, now);
      osc.frequency.exponentialRampToValueAtTime(988, now + 0.08);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.08, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.2);
    } catch {
      /* áudio indisponível */
    }
  }

  private findItem(itemUid: string): LiveFeedItem | undefined {
    return this.stdItems().find((x) => x.uid === itemUid) ?? this.liveItems().find((x) => x.uid === itemUid);
  }

  private patchItem(itemUid: string, patch: Partial<LiveFeedItem>): void {
    const patchList = (l: LiveFeedItem[]) => (l.some((x) => x.uid === itemUid) ? l.map((x) => (x.uid === itemUid ? { ...x, ...patch } : x)) : l);
    this.stdItems.update(patchList);
    this.liveItems.update(patchList);
  }

  /**
   * Compra em 1 clique:
   * - Se a extensão estiver conectada e o item tiver `hideoutToken` / `whisperToken`: envia direto pelo `/api/trade2/whisper` (teleporta para o hideout!).
   * - Caso contrário, copia whisper (se houver) ou abre no site oficial.
   */
  async buyItem(itemUid: string): Promise<void> {
    const item = this.findItem(itemUid);
    if (!item || item.buying) return;
    const token = item.hideoutToken || item.whisperToken;
    if (token && this.extReady()) {
      this.patchItem(itemUid, { buying: true, buyError: null });
      const res = await bridge.live.whisper(token);
      if (res.ok) {
        this.patchItem(itemUid, { buying: false, bought: item.hideoutToken ? 'hideout' : 'whisper', buyError: null });
        if (this.settings().focusGameOnBuy) bridge.live.focusGame();
        return;
      }
      this.patchItem(itemUid, { buying: false, buyError: res.error });
      return;
    }

    if (item.whisperText) {
      await bridge.clipboard.write(item.whisperText);
      this.patchItem(itemUid, { bought: 'copied', buyError: null });
      if (this.settings().focusGameOnBuy) bridge.live.focusGame();
      return;
    }

    await bridge.files.openExternal(item.url);
  }

  async copyWhisper(itemUid: string): Promise<void> {
    const item = this.findItem(itemUid);
    if (!item) return;
    const text = item.whisperText || this.buildFallbackWhisper(item);
    if (!text) return;
    await bridge.clipboard.write(text);
    this.patchItem(itemUid, { bought: 'copied', buyError: null });
    if (this.settings().focusGameOnBuy) bridge.live.focusGame();
  }

  async openItemSite(itemUid: string): Promise<void> {
    const item = this.findItem(itemUid);
    if (!item) return;
    await bridge.files.openExternal(item.url);
  }

  private buildFallbackWhisper(item: LiveFeedItem): string {
    const target = item.ign || item.account;
    if (!target) return '';
    const name = item.itemName !== item.baseType && item.baseType ? `${item.itemName} ${item.baseType}` : item.itemName || item.baseType;
    const price = item.amount > 0 ? ` listed for ${item.amount} ${item.currencyText}` : '';
    return `@${target} Hi, I would like to buy your ${name}${price} in ${item.league}`;
  }

  private mapExchangeListings(
    rawList: RawExchangeResult[],
    want: { id: string; text: string; image: string },
    league: string,
    queryId: string,
    searchName: string,
    sort: LiveSortMode,
    maxPrice?: number | null,
  ): LiveFeedItem[] {
    const now = Date.now();
    const url = `https://www.pathofexile.com/trade2/exchange/poe2/${encodeURIComponent(league)}/${encodeURIComponent(queryId)}`;
    const out: LiveFeedItem[] = [];
    for (const r of rawList) {
      const offer = r.listing?.offers?.[0];
      if (!offer || !offer.item.amount) continue;
      const cur = this.data.currency(offer.exchange.currency);
      const rate = Math.round((offer.exchange.amount / offer.item.amount) * 100) / 100;
      if (maxPrice != null && maxPrice > 0 && rate > maxPrice) continue;
      const status: LiveFeedItem['status'] = r.listing.account?.online ? (r.listing.account.online.status === 'afk' ? 'afk' : 'online') : 'offline';
      const acc = r.listing.account?.name ?? '';
      const ign = r.listing.account?.lastCharacterName ?? '';
      const payText = cur?.text ?? offer.exchange.currency;
      const whisper =
        r.listing.whisper ||
        (ign || acc ? `@${ign || acc} Hi, I'd like to buy your ${offer.item.amount} ${want.text} for ${offer.exchange.amount} ${payText} in ${league}` : '');
      out.push({
        uid: uid(),
        searchId: 'std',
        searchName,
        league,
        queryId,
        url,
        listingId: r.id || uid(),
        itemName: want.text,
        baseType: '',
        rarity: 'currency',
        icon: want.image,
        ilvl: null,
        corrupted: false,
        mirrored: false,
        dps: null,
        amount: rate,
        currency: offer.exchange.currency,
        currencyText: payText,
        currencyImage: cur?.image ?? '',
        div: this.price.toDiv(offer.exchange.currency, rate),
        instant: false,
        hideoutToken: '',
        whisperToken: '',
        whisperText: whisper,
        account: acc,
        ign,
        status,
        indexed: r.listing.indexed,
        mods: [`${offer.item.amount}× ${want.text} ⇄ ${offer.exchange.amount}× ${payText}`, `Stock: ${offer.item.stock}`],
        tip: null,
        receivedAt: now,
      });
    }
    if (sort === 'price_desc') out.sort((a, b) => (b.div ?? -Infinity) - (a.div ?? -Infinity));
    else if (sort === 'price_asc') out.sort((a, b) => (a.div ?? Infinity) - (b.div ?? Infinity));
    return out.slice(0, 60);
  }

  private async mapListings(rawItems: RawLiveListing[], searchId: string, searchName: string, league: string, queryId: string): Promise<LiveFeedItem[]> {
    const now = Date.now();
    const mapped: LiveFeedItem[] = [];
    for (const r of rawItems) {
      if (!r?.item || !r?.listing) continue;
      const price = r.listing.price;
      const cur = price ? this.data.currency(price.currency) : undefined;
      const title = cleanMarkup(r.item.name || r.item.typeLine || r.item.baseType || 'Item');
      const base = cleanMarkup(r.item.typeLine || r.item.baseType || '');
      const mods = [
        ...modTexts(r.item.enchantMods),
        ...modTexts(r.item.implicitMods),
        ...modTexts(r.item.fracturedMods),
        ...modTexts(r.item.desecratedMods),
        ...modTexts(r.item.explicitMods),
        ...modTexts(r.item.craftedMods),
      ].slice(0, 6);
      const status: LiveFeedItem['status'] = r.listing.account?.online ? (r.listing.account.online.status === 'afk' ? 'afk' : 'online') : 'offline';
      const icon = typeof r.item.icon === 'string' && r.item.icon.startsWith('https://web.poecdn.com/') ? r.item.icon : '';
      mapped.push({
        uid: uid(),
        searchId,
        searchName,
        league,
        queryId,
        url: tradeSearchUrl(league, queryId),
        listingId: r.id,
        itemName: title,
        baseType: base,
        rarity: rarityOf(r.item),
        icon,
        ilvl: r.item.ilvl ?? null,
        corrupted: !!r.item.corrupted,
        mirrored: !!r.item.mirrored,
        dps: typeof r.item.extended?.dps === 'number' ? r.item.extended.dps : null,
        amount: price?.amount ?? 0,
        currency: price?.currency ?? '',
        currencyText: cur?.text ?? price?.currency ?? '',
        currencyImage: cur?.image ?? '',
        div: price ? this.price.toDiv(price.currency, price.amount) : null,
        instant: r.listing.fee != null || !!r.listing.hideout_token,
        hideoutToken: r.listing.hideout_token ?? '',
        whisperToken: r.listing.whisper_token ?? '',
        whisperText: r.listing.whisper ?? '',
        account: r.listing.account?.name ?? '',
        ign: r.listing.account?.lastCharacterName ?? '',
        status,
        indexed: r.listing.indexed,
        mods,
        tip: toTip(r.item),
        receivedAt: now,
      });
    }
    return mapped;
  }
}
