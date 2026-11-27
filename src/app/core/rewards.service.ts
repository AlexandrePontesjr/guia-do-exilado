import { Injectable, inject } from '@angular/core';
import { DataService } from './data.service';
import type { GuideOptional, QuestReward, RewardItem } from './models';

/** Ícone (desenho próprio, ver shared/game-icon.component.ts) para cada tipo de item de recompensa. */
const ICONS: [RegExp, string][] = [
  [/support gem/i, 'gem-support'],
  [/spirit gem/i, 'gem-spirit'],
  [/skill gem|uncut/i, 'gem-skill'],
  [/gold/i, 'gold'],
  [/book|tome|scroll/i, 'book'],
  [/passive/i, 'passive'],
  [/charm/i, 'charm'],
  [/rune/i, 'rune'],
  [/ring$/i, 'ring'],
  [/amulet/i, 'amulet'],
  [/orb/i, 'orb'],
  [/waystone/i, 'waystone'],
  [/spikes|verisium|charter/i, 'tool'],
  [/potion|draught|flask/i, 'potion'],
  [/tattoo|lesson|horn/i, 'relic'],
];

@Injectable({ providedIn: 'root' })
export class RewardsService {
  private data = inject(DataService);

  /** "100 Gold, Uncut Skill Gem Level 5" → itens com ícone e nome (inglês/português conforme a preferência). */
  parse(items: string): RewardItem[] {
    return items
      .split(',')
      .map((p) => p.trim())
      .filter((p) => p && !/\[(DNT|UNUSED)/i.test(p))
      .map((part) => {
        const qty = /^(\d+)\s+/.exec(part)?.[1] ?? /\bx(\d+)\b/i.exec(part)?.[1];
        const level = /Level (\d+)/i.exec(part)?.[1];
        const tier = /Tier (\d+)/i.exec(part)?.[1];
        const name = part
          .replace(/\(Level \d+\)|Level \d+|\(Tier \d+\)|\bx\d+\b/gi, '')
          .replace(/^\d+\s+/, '')
          .trim();
        const icon = ICONS.find(([re]) => re.test(name))?.[1] ?? 'relic';
        let label = this.data.gameName(name, 'items');
        if (level) label += ` · nv. ${level}`;
        if (tier) label += ` · T${tier}`;
        if (qty) label = `${qty} ${label}`;
        return { icon, label, title: part };
      });
  }

  forReward(r: QuestReward): { from?: string; items: RewardItem[] } {
    return { from: r.from, items: this.parse(r.items) };
  }

  optional(o: GuideOptional): { text: string; reward: RewardItem[] } {
    if (typeof o === 'string') return { text: o, reward: [] };
    return { text: o.text, reward: o.reward ? this.parse(o.reward.items) : [] };
  }
}
