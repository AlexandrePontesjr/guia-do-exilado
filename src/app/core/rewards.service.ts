import { Injectable, inject } from '@angular/core';
import { I18n } from './i18n/i18n';
import { DataService } from './data.service';
import type { GuideOptional, QuestReward, RewardItem } from './models';

/** Ícone para cada tipo de item de recompensa (ver shared/game-icon.component.ts). */
const ICONS: [RegExp, string][] = [
  [/support gem/i, 'gem-support'],
  [/spirit gem/i, 'gem-spirit'],
  [/skill gem|uncut/i, 'gem-skill'],
  [/gold/i, 'gold'],
  [/book|tome|scroll/i, 'book'],
  [/passive/i, 'passive'],
  [/resistance|maximum (life|mana|spirit)|spirit$|attributes?$/i, 'passive'], // bônus permanentes de chefes
  [/charm/i, 'charm'],
  [/rune/i, 'rune'],
  [/^ring$|ring$/i, 'ring'],
  [/amulet/i, 'amulet'],
  [/orb/i, 'orb'],
  [/waystone/i, 'waystone'],
  [/flask/i, 'flask'], // frasco comum não é importante (só poções/tônicos permanentes)
  [/potion|draught/i, 'potion'],
  [/tattoo|lesson/i, 'relic'],
  [/weapon/i, 'tool'],
  [/spikes|verisium|charter|horn/i, 'tool'],
];

/**
 * Recompensas que importam na campanha (o resto, como ouro, fica de fora):
 * gemas (habilidade, suporte, espírito), pontos de passiva/livros e bônus permanentes
 * (poções/tônicos e tatuagens que dão atributos, vida ou resistência permanentes).
 */
const IMPORTANT = new Set(['gem-skill', 'gem-support', 'gem-spirit', 'book', 'passive', 'potion', 'relic']);

@Injectable({ providedIn: 'root' })
export class RewardsService {
  private data = inject(DataService);
  private i18n = inject(I18n);

  /** "100 Gold, Uncut Skill Gem Level 5" → itens com ícone e nome no idioma escolhido. */
  parse(items: string, onlyImportant = false): RewardItem[] {
    return items
      .split(',')
      .map((p) => p.trim())
      .filter((p) => p && !/\[(DNT|UNUSED)/i.test(p) && !/respec/i.test(p))
      .map((part) => {
        const qty = /^(\d+)\s+/.exec(part)?.[1] ?? /\bx(\d+)\b/i.exec(part)?.[1];
        const level = /Level (\d+)/i.exec(part)?.[1];
        const tier = /Tier (\d+)/i.exec(part)?.[1];
        const name = part
          .replace(/\(Level \d+\)|Level \d+|\(Tier \d+\)|\bx\d+\b/gi, '')
          .replace(/^\d+\s+/, '')
          .trim();
        const icon = ICONS.find(([re]) => re.test(name))?.[1] ?? 'relic';
        const pt = this.i18n.lang() !== 'en';
        let label = this.data.gameName(name, 'items');
        if (level) label += pt ? ` · nv. ${level}` : ` · lv. ${level}`;
        if (tier) label += ` · T${tier}`;
        if (qty) label = `${qty} ${label}`;
        return { icon, label, title: part };
      })
      .filter((it) => !onlyImportant || IMPORTANT.has(it.icon));
  }

  /** Recompensa de missão: só os itens importantes (some quando não sobra nenhum). */
  forReward(r: QuestReward): { from?: string; items: RewardItem[] } {
    return { from: r.from, items: this.parse(r.items, true) };
  }

  /** Opcional no idioma escolhido, com os itens que ele dá. */
  optional(o: GuideOptional): { text: string; reward: RewardItem[] } {
    if (typeof o === 'string') return { text: this.data.localize(o), reward: [] };
    const text = this.data.namesMode() === 'en' || this.i18n.lang() === 'en' ? (o.en ?? o.text) : this.data.localize(o.text);
    const items = [...(o.items ? this.parse(o.items, true) : []), ...(o.reward ? this.parse(o.reward.items, true) : [])];
    return { text, reward: items };
  }
}
