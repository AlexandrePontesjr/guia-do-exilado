import { Injectable, signal } from '@angular/core';
import { bridge } from './bridge';
import type { AppConfig, SavedString } from './models';

export const SEED_STRINGS: SavedString[] = [
  { id: 'seed-ms', name: 'Botas com velocidade de movimento', category: 'Vendedor', variants: ['"movement speed"'] },
  { id: 'seed-res', name: 'Resistências elementais', category: 'Vendedor', variants: ['"to (fire|cold|lightning) res"', '"all elemental res"'] },
  { id: 'seed-life', name: 'Vida máxima', category: 'Vendedor', variants: ['"to maximum life"'] },
  { id: 'seed-lvl', name: '+ nível de gemas', category: 'Vendedor', variants: ['"level of all"'] },
];

/** Versão do formato da config; sobe quando um padrão muda e precisa de migração. */
export const CONFIG_VERSION = 2;

export const DEFAULT_CONFIG: AppConfig = {
  version: CONFIG_VERSION,
  log: { file: null, character: '' },
  guide: { leagueStart: true, showOptionals: true, autoAdvance: true },
  timer: { enabled: true, autoStart: true, pauseOnFocusLoss: true, pauseAfk: true, afkSeconds: 10, pauseInHideout: true },
  hud: { enabled: true, locked: true, onlyWithGame: true, opacity: 0.94, showTimers: true, hideOutsideCampaign: true },
  hotkeys: { prev: '', next: '', pause: '', toggleHud: '', omnikey: 'Capslock', hideout: '', macroMenu: '' },
  macros: {
    items: [
      { id: 'm-hideout', label: 'Hideout', command: '/hideout' },
      { id: 'm-exit', label: 'Sair para a seleção', command: '/exit' },
      { id: 'm-dnd', label: 'Não perturbe', command: '/dnd' },
      { id: 'm-afk', label: 'AFK', command: '/afk' },
      { id: 'm-played', label: 'Tempo jogado', command: '/played' },
      { id: 'm-deaths', label: 'Mortes', command: '/deaths' },
    ],
  },
  itemInfo: { enabled: true, omnikey: true },
  updates: { autoCheck: true },
  ui: { lang: 'pt-BR', gameNames: 'both' },
  mapInfo: { enabled: true, ranks: {}, hidden: {} },
  regex: { gemLists: [], saved: [], exactGemNames: true, seeded: false },
};

function merge<T>(base: T, over: unknown): T {
  if (!over || typeof over !== 'object' || Array.isArray(base)) return (over as T) ?? base;
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [k, v] of Object.entries(over as Record<string, unknown>)) {
    const b = (base as Record<string, unknown>)[k];
    out[k] = b && typeof b === 'object' && !Array.isArray(b) ? merge(b, v) : v;
  }
  return out as T;
}

@Injectable({ providedIn: 'root' })
export class ConfigService {
  readonly config = signal<AppConfig>(structuredClone(DEFAULT_CONFIG));
  readonly loaded = signal(false);

  async load(): Promise<void> {
    const stored = await bridge.config.get();
    let cfg = merge(structuredClone(DEFAULT_CONFIG), stored ?? {});
    if ((cfg.version ?? 1) < 2) {
      // v2: omnikey passa a vir ligada, no CapsLock (padrão do Exile-UI).
      cfg = { ...cfg, version: 2, hotkeys: { ...cfg.hotkeys, omnikey: cfg.hotkeys.omnikey || 'Capslock' }, itemInfo: { ...cfg.itemInfo, omnikey: true } };
      await bridge.config.set(cfg);
    }
    if (!cfg.regex.seeded) {
      cfg = { ...cfg, regex: { ...cfg.regex, saved: [...SEED_STRINGS, ...cfg.regex.saved], seeded: true } };
      await bridge.config.set(cfg);
    }
    // Grava os padrões novos (ex.: macros) para o processo principal também enxergá-los.
    if (JSON.stringify(stored ?? {}) !== JSON.stringify(cfg)) await bridge.config.set(cfg);
    this.config.set(cfg);
    this.loaded.set(true);
    // Mudanças feitas pelo processo principal (ex.: atalho de mostrar/ocultar HUD).
    bridge.config.onChanged((c) => this.config.set(merge(structuredClone(DEFAULT_CONFIG), c)));
  }

  update(fn: (c: AppConfig) => AppConfig): void {
    const next = fn(structuredClone(this.config()));
    this.config.set(next);
    void bridge.config.set(next);
  }

  patch<K extends Exclude<keyof AppConfig, 'version'>>(section: K, values: Partial<AppConfig[K]>): void {
    this.update((c) => ({ ...c, [section]: { ...c[section], ...values } }));
  }
}
