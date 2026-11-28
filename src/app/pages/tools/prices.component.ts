import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { bridge } from '../../core/bridge';
import { ConfigService } from '../../core/config.service';
import { PriceDataService } from '../../core/price/price-data.service';
import { TPipe } from '../../core/i18n/i18n';

interface Row {
  id: string;
  name: string;
  icon: string;
  div: number;
  ex: number | null;
  change: number | null;
  volume: number | null;
}

/** Tipos do poe.ninja com câmbio (mesmos usados pela checagem de preço). */
export const NINJA_KINDS: { id: string; label: string }[] = [
  { id: 'Currency', label: 'Moedas' },
  { id: 'Fragments', label: 'Fragmentos' },
  { id: 'Runes', label: 'Runas' },
  { id: 'SoulCores', label: 'Núcleos de alma' },
  { id: 'Essences', label: 'Essências' },
  { id: 'Idols', label: 'Ídolos' },
  { id: 'UncutGems', label: 'Gemas brutas' },
  { id: 'LineageSupportGems', label: 'Gemas de apoio de linhagem' },
  { id: 'Abyss', label: 'Abismo' },
  { id: 'Ritual', label: 'Ritual' },
  { id: 'Expedition', label: 'Expedição' },
  { id: 'Delirium', label: 'Delírio' },
  { id: 'Breach', label: 'Brecha' },
];

/**
 * Tabela de preços do poe.ninja (no lugar do Rune-Ninja/Stash-Ninja do Exile-UI, que dependem de
 * ler a tela). Só consulta o poe.ninja, uma vez por categoria (guardado por 30 min), quando você abre.
 */
@Component({
  selector: 'app-prices',
  imports: [TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="head">
      <h1>{{ 'prices.title' | t }}</h1>
      <span class="muted">{{ league() }} · poe.ninja</span>
    </header>
    <div class="bar">
      <select (change)="kind.set($any($event.target).value); load()">
        @for (k of kinds; track k.id) {
          <option [value]="k.id" [selected]="kind() === k.id">{{ k.label }}</option>
        }
      </select>
      <input class="search" type="text" [placeholder]="'prices.search' | t" [value]="filter()" (input)="filter.set($any($event.target).value)" />
      <button class="btn small" (click)="load(true)" [disabled]="busy()">{{ 'prices.refresh' | t }}</button>
    </div>
    @if (error()) {
      <p class="err">{{ error() }}</p>
    }
    @if (busy()) {
      <p class="muted">{{ 'prices.loading' | t }}</p>
    }
    <div class="table">
      <div class="r head"><span>{{ 'prices.name' | t }}</span><span>Divine</span><span>Exalted</span><span>{{ 'prices.week' | t }}</span></div>
      @for (r of shown(); track r.id) {
        <div class="r">
          <span class="n">
            @if (r.icon) {
              <img [src]="r.icon" alt="" class="ico" loading="lazy" />
            } @else {
              <i class="ico ph"></i>
            }
            <span>{{ r.name }}</span>
          </span>
          <span class="num">{{ fmt(r.div) }}</span>
          <span class="num">{{ r.ex === null ? '—' : fmt(r.ex) }}</span>
          <span class="num" [class.up]="(r.change ?? 0) > 0" [class.down]="(r.change ?? 0) < 0">{{ r.change === null ? '—' : (r.change > 0 ? '+' : '') + r.change.toFixed(0) + '%' }}</span>
        </div>
      }
    </div>
    <p class="muted foot">{{ 'prices.note' | t }}</p>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 16px var(--page-x) 28px;
    }
    .head {
      display: flex;
      align-items: baseline;
      gap: 14px;
      h1 {
        margin: 0;
        font-family: var(--font-body);
        font-size: 2.2rem;
        font-weight: 600;
        color: #f4ebde;
      }
    }
    .bar {
      display: flex;
      gap: 10px;
      align-items: center;
      flex-wrap: wrap;
    }
    select,
    .search {
      padding: 8px 12px;
      border: 1px solid var(--line);
      border-radius: 8px;
      background: #0f0c0a;
      color: var(--text);
      font: inherit;
    }
    .search {
      flex: 1;
      min-width: 180px;
    }
    .muted {
      color: var(--muted);
    }
    .err {
      color: var(--danger);
      margin: 0;
    }
    .table {
      border: 1px solid var(--line);
      border-radius: 12px;
      background: #15110d;
      max-height: 56vh;
      overflow-y: auto;
    }
    .r {
      display: grid;
      grid-template-columns: 1fr 110px 110px 90px;
      gap: 10px;
      padding: 6px 14px;
      border-bottom: 1px solid var(--line);
      color: var(--text-2);
      &.head {
        position: sticky;
        top: 0;
        background: #1a1510;
        color: var(--muted);
        font-size: 0.9rem;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }
      .num {
        text-align: right;
        font-variant-numeric: tabular-nums;
      }
      .up {
        color: #9fd8a8;
      }
      .down {
        color: #e8785c;
      }
      .n {
        color: #f4ebde;
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
        font-size: 1.05rem;
      }
      .num {
        align-self: center;
      }
      .ico {
        width: 38px;
        height: 38px;
        flex: none;
        object-fit: contain;
        border-radius: 8px;
        background: #0f0c0a;
        &.ph {
          display: inline-block;
          border: 1px solid var(--line);
        }
      }
    }
    .foot {
      margin: 0;
      font-size: 0.95rem;
    }
  `,
})
export class PricesComponent implements OnInit {
  private cfg = inject(ConfigService);
  private data = inject(PriceDataService);

  protected readonly kinds = NINJA_KINDS;
  protected readonly kind = signal('Currency');
  protected readonly filter = signal('');
  protected readonly league = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  private readonly rows = signal<Row[]>([]);

  protected readonly shown = computed(() => {
    const q = this.filter().trim().toLowerCase();
    return this.rows().filter((r) => !q || r.name.toLowerCase().includes(q));
  });

  ngOnInit(): void {
    void this.load();
  }

  protected fmt(n: number): string {
    const r = n >= 100 ? Math.round(n) : n >= 10 ? Math.round(n * 10) / 10 : Math.round(n * 100) / 100;
    return r.toLocaleString('pt-BR');
  }

  protected async load(_force = false): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      if (!this.league()) {
        const wanted = this.cfg.config().price.league;
        if (wanted) this.league.set(wanted);
        else {
          const l = await bridge.price.leagues();
          if (!l.ok) throw new Error(l.error);
          this.league.set(l.data.suggested);
        }
      }
      // Os ícones vêm dos dados do trade (baixados uma vez e guardados em disco); sem eles a tabela segue sem imagens.
      await this.data.load().catch(() => null);
      const r = await bridge.price.ninja(this.league(), this.kind());
      if (!r.ok) throw new Error(r.error);
      if (!r.data) {
        this.rows.set([]);
        return;
      }
      const exRate = r.data.rates['exalted'];
      this.rows.set(
        Object.entries(r.data.lines)
          .map(([id, l]) => ({ id, name: l.name, icon: this.data.currency(l.name)?.image ?? '', div: l.value, ex: exRate ? l.value * exRate : null, change: l.change, volume: l.volume }))
          .sort((a, b) => b.div - a.div),
      );
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : String(e));
      this.rows.set([]);
    } finally {
      this.busy.set(false);
    }
  }
}
