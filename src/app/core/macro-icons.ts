import type { ChatMacro } from './models';

/** Ícones que o jogador pode escolher para uma macro (nomes do IconComponent). */
export const MACRO_ICONS = ['house', 'logout', 'bellOff', 'moon', 'timer', 'skull', 'chat', 'star', 'sword', 'heart', 'gem', 'compass'] as const;

/** Ícone da macro: o escolhido ou um palpite pelo comando (/hideout, /exit, /dnd...). */
export function macroIcon(m: Pick<ChatMacro, 'command' | 'icon'>): string {
  if (m.icon) return m.icon;
  const c = (m.command || '').trim().toLowerCase();
  if (/^\/hideout/.test(c)) return 'house';
  if (/^\/(exit|kick|logout)/.test(c)) return 'logout';
  if (/^\/dnd/.test(c)) return 'bellOff';
  if (/^\/afk/.test(c)) return 'moon';
  if (/^\/(played|age)/.test(c)) return 'timer';
  if (/^\/deaths?/.test(c)) return 'skull';
  return 'chat';
}
