import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { RewardItem } from '../core/models';
import { GameIconComponent } from './game-icon.component';

const KEYWORDS: [RegExp, string][] = [
  [/^waypoints?$/i, 'waypoint'],
  [/^portal$/i, 'portal'],
  [/^checkpoints?$/i, 'checkpoint'],
];

/** Texto do guia com ícones antes de palavras-chave (waypoint, portal, checkpoint). */
@Component({
  selector: 'app-guide-text',
  imports: [GameIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@for (p of parts(); track $index) {@if (p.icon) {<app-game-icon [name]="p.icon" [size]="iconSize()" class="gi" />}<span>{{ p.text }}</span>}`,
  styles: ':host{display:inline} .gi{margin:0 3px 0 1px}',
})
export class GuideTextComponent {
  readonly text = input('');
  readonly iconSize = input(16);
  protected readonly parts = computed(() =>
    this.text()
      .split(/(\s+)/)
      .map((w) => {
        const clean = w.replace(/[.,:;!?)]+$/, '');
        const icon = KEYWORDS.find(([re]) => re.test(clean))?.[1];
        return { text: w, icon };
      }),
  );
}

/** Linha de recompensa: "Renly:" + itens com ícone. */
@Component({
  selector: 'app-reward-line',
  imports: [GameIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (from()) {<app-game-icon name="npc" [size]="iconSize()" class="gi" /><span class="from">{{ from() }}:</span>}@for (it of items(); track $index) {<span class="it" [title]="it.label"><app-game-icon [name]="it.icon" [size]="iconSize()" class="gi" />@if (!compact()) {{{ it.label }}} @else if (qty(it.label)) {{{ qty(it.label) }}}</span>}`,
  styles: `:host{display:inline-flex;flex-wrap:wrap;align-items:center;gap:2px 10px}
    .gi{margin-right:4px} .from{color:#ffd76a;font-weight:600;margin-right:2px} .it{display:inline-flex;align-items:center;white-space:nowrap}`,
})
export class RewardLineComponent {
  readonly from = input<string | undefined>();
  readonly items = input<RewardItem[]>([]);
  readonly iconSize = input(16);
  /** Só ícones (o nome aparece ao passar o mouse): para o HUD. */
  readonly compact = input(false);
  protected qty(label: string): string {
    return /^\d+/.exec(label)?.[0] ?? '';
  }
}
