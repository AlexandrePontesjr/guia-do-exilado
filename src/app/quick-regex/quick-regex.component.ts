import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, OnDestroy, computed, inject, signal } from '@angular/core';
import { bridge, type QuickRegexItem, type QuickRegexPayload } from '../core/bridge';
import { ConfigService } from '../core/config.service';
import { I18n, TPipe } from '../core/i18n/i18n';
import { IconComponent } from '../shared/icon.component';

const CX = 190;
const CY = 190;
const R_OUT = 178;
const R_IN = 62;

/**
 * Menu rápido de regex (overlay do jogo): aparece ao apertar a tecla (F6), mostra as buscas
 * favoritas e, ao escolher (mouse, setas+Enter ou número), copia e aplica no campo de busca.
 * Estilos: lista (padrão), compacto e radial.
 */
@Component({
  selector: 'app-quick-regex',
  imports: [TPipe, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './quick-regex.component.html',
  styleUrl: './quick-regex.component.scss',
})
export class QuickRegexComponent implements AfterViewInit, OnDestroy {
  private host = inject(ElementRef<HTMLElement>);
  private cfg = inject(ConfigService);
  protected i18n = inject(I18n);

  protected readonly items = signal<QuickRegexItem[]>([]);
  protected readonly style = signal<QuickRegexPayload['style']>('list');
  protected readonly sel = signal(0);
  /** Busca com mais de uma variação: escolhe qual copiar. */
  protected readonly sub = signal<QuickRegexItem | null>(null);
  protected readonly key = computed(() => this.cfg.config().hotkeys.regexMenu || '');
  private subs: (() => void)[] = [];
  private ro: ResizeObserver | null = null;

  protected readonly sectors = computed(() => {
    const n = Math.max(1, this.items().length);
    const gap = 0.02;
    return this.items().map((it, i) => {
      const a0 = (i / n) * Math.PI * 2 - Math.PI / 2 - Math.PI / n + gap;
      const a1 = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2 - Math.PI / n - gap;
      const pt = (r: number, a: number) => `${(CX + r * Math.cos(a)).toFixed(1)} ${(CY + r * Math.sin(a)).toFixed(1)}`;
      const large = a1 - a0 > Math.PI ? 1 : 0;
      const d = `M${pt(R_OUT, a0)}A${R_OUT} ${R_OUT} 0 ${large} 1 ${pt(R_OUT, a1)}L${pt(R_IN, a1)}A${R_IN} ${R_IN} 0 ${large} 0 ${pt(R_IN, a0)}Z`;
      const mid = (a0 + a1) / 2;
      const rl = (R_OUT + R_IN) / 2 + 6;
      return { it, i, d, lx: CX + rl * Math.cos(mid), ly: CY + rl * Math.sin(mid) };
    });
  });

  constructor() {
    document.body.classList.add('hud-mode');
    this.subs.push(
      bridge.regex.onShow((p) => {
        this.items.set(p.items);
        this.style.set(p.style);
        this.sub.set(null);
        const last = p.last ? p.items.findIndex((x) => x.id === p.last) : -1;
        this.sel.set(last >= 0 ? last : 0);
      }),
      bridge.regex.onKey((k) => this.onKey(k)),
    );
  }

  ngAfterViewInit(): void {
    const el = this.host.nativeElement as HTMLElement;
    this.ro = new ResizeObserver(() => {
      const menu = el.querySelector('.menu') as HTMLElement | null;
      if (menu) bridge.regex.size(Math.ceil(menu.getBoundingClientRect().height) + 8);
    });
    this.ro.observe(el);
  }

  ngOnDestroy(): void {
    this.subs.forEach((u) => u());
    this.ro?.disconnect();
  }

  /** Lista que está na tela agora: as buscas ou, no submenu, as variações da busca escolhida. */
  protected rows = computed(() => {
    const s = this.sub();
    return s ? s.variants.map((v, i) => ({ id: s.id + ':' + i, name: v, variant: i })) : this.items().map((it, i) => ({ id: it.id, name: it.name, variant: i }));
  });

  protected onKey(k: string): void {
    const n = this.rows().length;
    if (!n) return;
    if (k === 'Up') this.sel.update((i) => (i - 1 + n) % n);
    else if (k === 'Down') this.sel.update((i) => (i + 1) % n);
    else if (k === 'Return') this.choose(this.sel());
    else if (/^[1-9]$/.test(k) && Number(k) <= n) this.choose(Number(k) - 1);
  }

  protected choose(i: number): void {
    const s = this.sub();
    if (s) {
      bridge.regex.pick(s.id, i);
      return;
    }
    const it = this.items()[i];
    if (!it) return;
    if (it.variants.length > 1) {
      this.sub.set(it);
      this.sel.set(0);
    } else bridge.regex.pick(it.id, 0);
  }

  protected back(): void {
    this.sub.set(null);
    this.sel.set(0);
  }

  protected close(): void {
    bridge.regex.close();
  }

  /** Ícone pela palavra do nome da busca (botas, resistências, vida...). */
  protected icon(name: string): string {
    const n = name.toLowerCase();
    if (/bota|boot|moviment|movement|speed/.test(n)) return 'route';
    if (/resist|armou?r|armadura|escudo|shield|defes/.test(n)) return 'shield';
    if (/vida|life|heart/.test(n)) return 'heart';
    if (/mana|spirit|esp[ií]rito/.test(n)) return 'drop';
    if (/gema|gem|n[ií]vel|level|skill|habilidade/.test(n)) return 'spark';
    if (/arma|weapon|bow|arco|sword|espada|dano|damage/.test(n)) return 'sword';
    return 'bookmark';
  }

  /** Nome curto para o setor do radial. */
  protected label(name: string): string {
    return name.length > 14 ? name.slice(0, 13).trimEnd() + '…' : name;
  }

  protected short(text: string): string {
    return text.length > 46 ? text.slice(0, 45) + '…' : text;
  }
}
