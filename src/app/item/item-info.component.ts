import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, OnDestroy, computed, inject, signal } from '@angular/core';
import { bridge } from '../core/bridge';
import { I18n, TPipe } from '../core/i18n/i18n';
import { ItemMod, modifiersPage, parseItem } from '../core/item-parser';
import { ConfigService } from '../core/config.service';
import { MapInfoService } from '../core/map-info.service';
import { DataService } from '../core/data.service';
import type { MapModHit } from '../core/map-parser';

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

  /** Lista completa (aberta pelo "Ver outros"); começa recolhida a cada waystone novo. */
  protected readonly expanded = signal(false);

  /**
   * Resumo do waystone: os modificadores que importam (nota 3–4; ou 2 se não houver)
   * ficam à vista, o resto vai para "Ver outros".
   */
  protected readonly verdict = computed(() => {
    const mp = this.mapInfo();
    const empty = [] as MapModHit[];
    if (!mp) return { key: empty, wanted: empty, rest: empty, interest: 0, dangerText: '' };
    // Pontos de atenção: notas 3–4 (ou 2, se não houver nada pior).
    const cut = mp.mods.some((m) => m.rank >= 3) ? 3 : 2;
    const key = mp.mods.filter((m) => m.rank >= cut);
    const wanted = mp.mods.filter((m) => (m.interest ?? 0) > 0 && m.rank < cut).sort((x, y) => (y.interest ?? 0) - (x.interest ?? 0));
    const hideNeutral = this.cfg.config().mapInfo.hideNeutral;
    const rest = mp.mods.filter((m) => m.rank < cut && !(m.interest ?? 0) && !(hideNeutral && m.rank === 0));
    // Interesse do mapa: a maior estrela entre os mods; propriedades que batem o mínimo contam como desejável.
    let interest = Math.max(0, ...mp.mods.map((m) => m.interest ?? 0));
    if (!interest && mp.summary.some((s) => s.ok)) interest = 1;
    const n = key.length;
    const one = n === 1 ? '1' : 'N';
    const dangerText =
      mp.danger >= 4
        ? this.i18n.t('map.verdict.avoid' + one, { n })
        : mp.danger === 3
          ? this.i18n.t('map.verdict.danger' + one, { n })
          : mp.danger === 2
            ? this.i18n.t('map.verdict.warn' + one, { n })
            : this.i18n.t('map.verdict.ok');
    return { key, wanted, rest, interest, dangerText };
  });

  protected skulls(danger: number): string {
    return danger >= 2 ? '☠'.repeat(Math.min(3, danger - 1)) : '';
  }

  protected stars(n: number): string {
    return '★'.repeat(Math.max(0, Math.min(3, n)));
  }

  protected cycle(id: string): void {
    this.maps.cycleRank(id);
  }

  protected readonly affixMods = computed(() => (this.item()?.mods ?? []).filter((m) => m.kind === 'prefix' || m.kind === 'suffix'));
  protected readonly otherMods = computed(() => (this.item()?.mods ?? []).filter((m) => m.kind !== 'prefix' && m.kind !== 'suffix'));

  constructor() {
    document.body.classList.add('hud-mode');
    this.unsub = bridge.item.onShow((text) => {
      this.expanded.set(this.cfg.config().mapInfo.compact === false);
      this.raw.set(text);
    });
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
    // A busca da wiki cai direto na página quando o nome existe (e lista resultados quando não).
    const wiki = (page: string) => 'https://www.poe2wiki.net/index.php?search=' + encodeURIComponent(page);
    const db = (page: string) => 'https://poe2db.tw/us/' + encodeURIComponent(page.replace(/ /g, '_'));
    const out: { label: string; url: string }[] = [];
    const main = it.rarity === 'Unique' || !it.base ? it.name : it.base;
    if (main) out.push({ label: 'Wiki: ' + main, url: wiki(main) });
    if (main) out.push({ label: 'poe2db: ' + main, url: db(main) });
    const modsPage = modifiersPage(it);
    if (modsPage) out.push({ label: this.i18n.t('item.link.poe2db'), url: db(modsPage) + '#ModifiersCalc' });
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
