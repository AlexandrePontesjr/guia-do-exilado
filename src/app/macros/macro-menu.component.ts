import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, OnDestroy, inject, signal } from '@angular/core';
import { bridge } from '../core/bridge';
import { TPipe } from '../core/i18n/i18n';

/** Paleta de chat macros: aparece ao lado do cursor; clique ou 1–9 escolhe, Esc fecha. */
@Component({
  selector: 'app-macro-menu',
  imports: [TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="menu">
      @for (m of items(); track $index) {
        <button (click)="run($index)">
          <span class="num">{{ $index + 1 }}</span>
          <span class="label">{{ m.label || m.command }}</span>
          <span class="cmd">{{ m.command }}</span>
        </button>
      }
      <div class="hint">{{ 'macros.menuHint' | t }}</div>
    </div>
  `,
  styles: `
    :host { display: block; padding: 4px; user-select: none; }
    .menu {
      background: rgba(0, 0, 0, 0.95);
      border: 1px solid #7a6650;
      border-radius: 6px;
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.7);
      overflow: hidden;
    }
    button {
      display: flex; align-items: center; gap: 12px; width: 100%;
      padding: 8px 12px; border: none; border-bottom: 1px solid #1d1813;
      background: transparent; color: #fff; cursor: pointer; text-align: left;
      font-family: var(--font-title); font-size: 18px; font-weight: 700;
    }
    button:hover { background: #2a1a0d; color: #ffb25c; }
    .num {
      flex: none; width: 28px; height: 28px; display: grid; place-items: center;
      border-radius: 4px; background: #ff9a3c; color: #000; font-size: 16px;
    }
    .label { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .cmd { font-family: Consolas, monospace; font-size: 13px; font-weight: 400; color: #a3968a; }
    .hint { padding: 6px 12px; font-size: 13px; color: #a3968a; text-align: center; }
  `,
})
export class MacroMenuComponent implements AfterViewInit, OnDestroy {
  private host = inject(ElementRef<HTMLElement>);
  protected readonly items = signal<{ label: string; command: string }[]>([]);
  private unsub: (() => void) | null = null;
  private ro: ResizeObserver | null = null;

  constructor() {
    document.body.classList.add('hud-mode');
    this.unsub = bridge.macros.onShow((items) => this.items.set(items));
  }

  ngAfterViewInit(): void {
    const el = this.host.nativeElement as HTMLElement;
    this.ro = new ResizeObserver(() => {
      const menu = el.querySelector('.menu') as HTMLElement | null;
      if (menu) bridge.macros.size(Math.ceil(menu.getBoundingClientRect().height) + 8);
    });
    this.ro.observe(el);
  }

  ngOnDestroy(): void {
    this.unsub?.();
    this.ro?.disconnect();
  }

  protected run(i: number): void {
    bridge.macros.run(i);
  }
}
