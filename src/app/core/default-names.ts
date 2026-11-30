import type { AppConfig, UiLang } from './models';

/**
 * Nomes dos itens que o app cria sozinho (macros e buscas iniciais, alarmes prontos). Ficam gravados na config do jogador,
 * então ao trocar o idioma da interface só os que ainda estão com o nome original são traduzidos (o que o jogador renomeou fica).
 */
type Pair = { pt: string; en: string };

const MACROS: Record<string, Pair> = {
  'm-exit': { pt: 'Sair para a seleção', en: 'Exit to character select' },
  'm-dnd': { pt: 'Não perturbe', en: 'Do not disturb' },
  'm-played': { pt: 'Tempo jogado', en: 'Time played' },
  'm-deaths': { pt: 'Mortes', en: 'Deaths' },
};

const SEEDS: Record<string, Pair> = {
  'seed-ms': { pt: 'Botas com velocidade de movimento', en: 'Boots with movement speed' },
  'seed-res': { pt: 'Resistências elementais', en: 'Elemental resistances' },
  'seed-life': { pt: 'Vida máxima', en: 'Maximum life' },
  'seed-lvl': { pt: '+ nível de gemas', en: '+ level of gems' },
};

const CATEGORY: Pair = { pt: 'Vendedor', en: 'Vendor' };

export const ALARM_PRESETS: Record<string, Pair> = {
  p1: { pt: 'Pausa rápida', en: 'Quick break' },
  p2: { pt: 'Verificar trade', en: 'Check trade' },
  p3: { pt: 'Sessão de farm', en: 'Farm session' },
  p4: { pt: 'Hora de descansar', en: 'Time to rest' },
};

const code = (l: UiLang): 'pt' | 'en' => (l === 'en' ? 'en' : 'pt');

/** Idioma inicial na 1ª abertura: o do Windows (português se for pt-*, senão inglês). */
export function osLang(): UiLang {
  const l = typeof navigator !== 'undefined' ? String(navigator.language || '').toLowerCase() : '';
  return l.startsWith('pt') ? 'pt-BR' : 'en';
}

/** Traduz o texto se ele ainda é o nome original (em qualquer idioma) do item pronto. */
export function swapName(text: string, pair: Pair | undefined, to: UiLang): string {
  if (!pair) return text;
  return text === pair.pt || text === pair.en ? pair[code(to)] : text;
}

/** Devolve a config com os nomes prontos (macros, buscas iniciais) no idioma `to`. */
export function translateDefaults(cfg: AppConfig, to: UiLang): AppConfig {
  return {
    ...cfg,
    macros: { ...cfg.macros, items: cfg.macros.items.map((m) => ({ ...m, label: swapName(m.label, MACROS[m.id], to) })) },
    regex: {
      ...cfg.regex,
      saved: cfg.regex.saved.map((s) => (SEEDS[s.id] ? { ...s, name: swapName(s.name, SEEDS[s.id], to), category: swapName(s.category, CATEGORY, to) } : s)),
    },
  };
}

/** Itens iniciais da busca do vendedor no idioma `to` (SEED_STRINGS do ConfigService). */
export const seedName = (id: string, to: UiLang, fallback: string): string => (SEEDS[id] ? SEEDS[id][code(to)] : fallback);
export const vendorCategory = (to: UiLang): string => CATEGORY[code(to)];
