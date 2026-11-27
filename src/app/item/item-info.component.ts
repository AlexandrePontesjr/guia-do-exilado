import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, OnDestroy, computed, inject, signal } from '@angular/core';
import { bridge } from '../core/bridge';
import { I18n, TPipe } from '../core/i18n/i18n';
import { ItemMod, parseItem } from '../core/item-parser';
import { ConfigService } from '../core/config.service';
import { MapInfoService } from '../core/map-info.service';
import { DataService } from '../core/data.service';
import { MAP_MOD_TYPES } from '../core/map-mods-pt';

/**
 * Item info: aparece perto do cursor quando um item do PoE2 é copiado
 * (Ctrl+Alt+C no jogo, ou a omnikey opcional). Só lê a área de transferência.
 */
@Component({
  selector: 'app-item-info',
  imports: [TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './item-info.component.html',
  styleUrl: './item-info.component.scss',
})
export class ItemInfoComponent implements AfterViewInit, OnDestroy {
  private host = inject(ElementRef<HTMLElement>);
  private i18n = inject(I18n);
  private readonly raw = signal('');
  protected readonly item = computed(() => parseItem(this.raw()));
  private unsub: (() => void) | null = null;
  private ro: ResizeObserver | null = null;

  private maps = inject(MapInfoService);
  private data = inject(DataService);

  /** Nome do jogo em inglês, português ou os dois (Configurações → Idioma). */
  protected gameName(en: string, kind?: 'classes' | 'bases' | 'uniques' | 'areas'): string {
    return this.data.gameName(en, kind);
  }
  private cfg = inject(ConfigService);

  /** Waystone copiado → painel de map-info no lugar do item info. */
  protected readonly mapInfo = computed(() => {
    const it = this.item();
    if (!it || !this.cfg.config().mapInfo.enabled || !this.maps.isMap(it)) return null;
    return this.maps.parse(it);
  });

  protected readonly mapGroups = computed(() => {
    const mp = this.mapInfo();
    if (!mp) return [];
    return MAP_MOD_TYPES.map((type) => ({ type, mods: mp.mods.filter((m) => m.type === type) })).filter((g) => g.mods.length);
  });

  protected cycle(id: string): void {
    this.maps.cycleRank(id);
  }

  protected readonly affixMods = computed(() => (this.item()?.mods ?? []).filter((m) => m.kind === 'prefix' || m.kind === 'suffix'));
  protected readonly otherMods = computed(() => (this.item()?.mods ?? []).filter((m) => m.kind !== 'prefix' && m.kind !== 'suffix'));

  constructor() {
    document.body.classList.add('hud-mode');
    this.unsub = bridge.item.onShow((text) => this.raw.set(text));
  }

  ngAfterViewInit(): void {
    const panel = this.host.nativeElement as HTMLElement;
    this.ro = new ResizeObserver(() => {
      const el = panel.querySelector('.card') as HTMLElement | null;
      if (el) bridge.item.size(Math.ceil(el.getBoundingClientRect().height) + 8);
    });
    this.ro.observe(panel);
  }

  ngOnDestroy(): void {
    this.unsub?.();
    this.ro?.disconnect();
  }

  protected rarityClass(r: string): string {
    return 'r-' + (r || 'normal').toLowerCase();
  }

  protected tierClass(m: ItemMod): string {
    if (m.tier == null) return 't-none';
    if (m.tier <= 1) return 't-1';
    if (m.tier === 2) return 't-2';
    if (m.tier === 3) return 't-3';
    if (m.tier <= 5) return 't-4';
    return 't-low';
  }

  protected kindLabel(m: ItemMod): string {
    return m.kind === 'prefix' ? 'P' : m.kind === 'suffix' ? 'S' : '';
  }

  /** Atalhos para sites de referência (abrem no navegador padrão). */
  protected readonly links = computed(() => {
    const it = this.item();
    if (!it) return [];
    const wiki = (page: string) => 'https://www.poe2wiki.net/wiki/' + encodeURIComponent(page.replace(/ /g, '_'));
    const out: { label: string; url: string }[] = [];
    const main = it.rarity === 'Unique' || !it.base ? it.name : it.base;
    if (main) out.push({ label: 'Wiki: ' + main, url: wiki(main) });
    if (it.itemClass) out.push({ label: 'Wiki: ' + it.itemClass, url: wiki(it.itemClass) });
    const base = it.base || it.name;
    if (base) out.push({ label: this.i18n.t('item.link.poe2db'), url: 'https://poe2db.tw/us/' + encodeURIComponent(base.replace(/ /g, '_')) });
    out.push({ label: 'Craft of Exile', url: 'https://www.craftofexile.com/?game=poe2' });
    return out;
  });

  protected interactive(on: boolean): void {
    bridge.item.interactive(on);
  }

  protected open(url: string): void {
    void bridge.files.openExternal(url);
    bridge.item.hide();
  }

  protected rollClass(r: number): string {
    return r >= 0.9 ? 'r-top' : r >= 0.6 ? 'r-good' : r >= 0.3 ? 'r-mid' : 'r-low';
  }

  protected pct(v: number | undefined): number {
    return Math.round((v ?? 0) * 100);
  }

  protected slots(n: number, max: number): number[] {
    return Array.from({ length: Math.max(n, max) }, (_, i) => (i < n ? 1 : 0));
  }
}
