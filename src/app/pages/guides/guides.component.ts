import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { bridge } from '../../core/bridge';
import { DataService } from '../../core/data.service';
import { CRAFT_BASICO, GUIDES } from '../../core/guides/craft-basico';
import { GuideIconsService } from '../../core/guides/guide-icons.service';
import type { Guide } from '../../core/guides/guide-types';
import { TPipe } from '../../core/i18n/i18n';
import { IconComponent } from '../../shared/icon.component';
import { DecisionTreeComponent } from './decision-tree.component';
import { WorkshopComponent } from './workshop.component';

const KEY = 'gde.guides.v1';

interface Seg {
  t: string;
  b: boolean;
}

/**
 * Aba Guias: biblioteca de guias e leitor com capítulos. O conteúdo vive em core/guides (texto original,
 * conferido nas páginas do PoE2DB). Ícones das currencies vêm do poe.ninja; sem rede, o guia funciona sem eles.
 */
@Component({
  selector: 'app-guides',
  imports: [TPipe, IconComponent, WorkshopComponent, DecisionTreeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './guides.component.html',
  styleUrl: './guides.component.scss',
})
export class GuidesComponent {
  protected icons = inject(GuideIconsService);
  private game = inject(DataService);

  protected readonly guides = GUIDES;
  /** Guia aberto (null = biblioteca). */
  protected readonly openId = signal<string | null>(null);
  protected readonly chapter = signal(0);
  private progress: Record<string, number> = this.load();

  protected readonly guide = computed<Guide | null>(() => GUIDES.find((g) => g.id === this.openId()) ?? null);
  protected readonly current = computed(() => this.guide()?.chapters[this.chapter()] ?? null);

  constructor() {
    this.icons.load();
    effect(() => {
      const g = this.openId();
      if (g) {
        this.progress[g] = this.chapter();
        try {
          localStorage.setItem(KEY, JSON.stringify(this.progress));
        } catch {
          /* sem espaço */
        }
      }
    });
  }

  private load(): Record<string, number> {
    try {
      return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, number>;
    } catch {
      return {};
    }
  }

  protected open(g: Guide): void {
    this.openId.set(g.id);
    this.chapter.set(Math.min(this.progress[g.id] ?? 0, g.chapters.length - 1));
  }

  protected back(): void {
    this.openId.set(null);
  }

  protected go(i: number): void {
    this.chapter.set(i);
    document.querySelector('.guides-body')?.scrollTo({ top: 0 });
  }

  protected next(): void {
    const g = this.guide();
    if (g && this.chapter() < g.chapters.length - 1) this.go(this.chapter() + 1);
  }

  protected prev(): void {
    if (this.chapter() > 0) this.go(this.chapter() - 1);
  }

  /** Divide "texto **negrito** texto" em pedaços, sem usar innerHTML. */
  protected segs(text: string): Seg[] {
    return this.game.localize(text).split('**').map((t, i) => ({ t, b: i % 2 === 1 }));
  }

  protected num(i: number): string {
    return String(i + 1).padStart(2, '0');
  }

  /** Raridade no idioma do jogo. */
  protected rarityLabel(r: string): string {
    return this.game.term('rarity.' + r);
  }

  /** Nome de item/currency no idioma do jogo (inglês, ou português oficial do PoE2DB). */
  protected gn(name: string): string {
    return this.game.gameName(name);
  }

  /** Troca nomes do jogo citados no texto pelo idioma do jogo (só age no modo português). */
  protected loc(text: string): string {
    return this.game.localize(text);
  }

  protected openLink(url: string): void {
    void bridge.files.openExternal(url);
  }

  protected readonly first = CRAFT_BASICO;
}
