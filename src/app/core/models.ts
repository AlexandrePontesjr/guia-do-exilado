export interface AreaInfo {
  id: string;
  act: number;
  name: string;
  town?: boolean;
  levelMin?: number;
  levelMax?: number;
}

export interface GemInfo {
  name: string;
  type: 'skill' | 'spirit' | 'support';
  tier: number;
  attr: 'str' | 'dex' | 'int' | 'none';
}

export type StepKind = 'boss' | 'quest' | 'travel' | 'optional' | 'town';
export type StepTag = 'optional' | 'leaguestart' | 'twink';

/** Recompensa de missão: itens em inglês como no jogo ("100 Gold, Uncut Support Gem"). */
export interface QuestReward {
  quest: string;
  items: string;
  from?: string;
}

export type GuideOptional = string | { text: string; reward?: QuestReward };

export interface GuideStep {
  id: string;
  area: string;
  kind: StepKind;
  title: string;
  target?: string;
  notes?: string[];
  /** Conteúdo opcional mostrado embaixo do objetivo principal (não é um passo à parte). */
  optionals?: GuideOptional[];
  /** Recompensas oficiais de missão recebidas neste passo (dados do poe2db). */
  rewards?: QuestReward[];
  tags?: StepTag[];
}

export interface GuideAct {
  act: number;
  draft?: boolean;
  steps: GuideStep[];
}

export interface GuideFile {
  meta: { name: string; version: string; note?: string };
  acts: GuideAct[];
}

/** Passo já "achatado", com o ato e a posição global. */
export interface FlatStep extends GuideStep {
  act: number;
  draft: boolean;
}

export interface SavedString {
  id: string;
  name: string;
  category: string;
  variants: string[];
}

export type UiLang = 'pt-BR' | 'en';
export type GameNamesMode = 'both' | 'en' | 'pt';

export interface ChatMacro {
  id: string;
  label: string;
  command: string;
}

export interface GemList {
  id: string;
  name: string;
  gems: string[];
}

export interface AppConfig {
  version?: number;
  log: { file: string | null; character: string };
  guide: { leagueStart: boolean; showOptionals: boolean; autoAdvance: boolean };
  timer: {
    enabled: boolean;
    autoStart: boolean;
    pauseOnFocusLoss: boolean;
    pauseAfk: boolean;
    afkSeconds: number;
    pauseInHideout: boolean;
  };
  hud: {
    enabled: boolean;
    locked: boolean;
    onlyWithGame: boolean;
    opacity: number;
    showTimers: boolean;
    hideOutsideCampaign: boolean;
    position?: { x: number; y: number };
  };
  hotkeys: { prev: string; next: string; pause: string; toggleHud: string; omnikey: string; hideout: string; macroMenu: string };
  macros: { items: ChatMacro[] };
  updates: { autoCheck: boolean };
  ui: { lang: UiLang; gameNames: GameNamesMode };
  itemInfo: { enabled: boolean; omnikey: boolean };
  mapInfo: { enabled: boolean; ranks: Record<string, number>; hidden: Record<string, boolean> };
  regex: { gemLists: GemList[]; saved: SavedString[]; exactGemNames: boolean; seeded: boolean };
}

export interface LogAreaEvent {
  type: 'area';
  areaId: string;
  areaLevel: number;
  seed: string | null;
  time: string | null;
  initial: boolean;
}
export interface LogLevelEvent {
  type: 'level';
  character: string;
  className: string;
  level: number;
  time: string | null;
  initial: boolean;
}
export interface LogLoginEvent {
  type: 'login';
  time: string | null;
  initial: boolean;
}
export interface LogStatusEvent {
  type: 'status';
  file: string | null;
  ok: boolean;
  error?: string;
}
export interface LogDeathEvent {
  type: 'death';
  character: string;
  time: string | null;
  initial: boolean;
}
export type LogEvent = LogAreaEvent | LogLevelEvent | LogLoginEvent | LogStatusEvent | LogDeathEvent;

export interface EnvInfo {
  focusDetection: boolean;
  poeFocused: boolean;
  appFocused: boolean;
  idleSec: number;
}

/** Item de recompensa já interpretado, pronto para exibir. */
export interface RewardItem {
  icon: string;
  label: string;
  title: string;
}

export type LevelState = 'none' | 'ok' | 'edge' | 'warn' | 'danger';

export interface HudSnapshot {
  actLabel: string;
  areaName: string;
  stepTitle: string;
  stepKind: StepKind;
  stepNotes: string[];
  optionals: { text: string; reward: RewardItem[] }[];
  rewards: { from?: string; items: RewardItem[] }[];
  destination: string;
  progress: string;
  hasPrev: boolean;
  hasNext: boolean;
  timer: { enabled: boolean; total: string; act: string; state: 'idle' | 'running' | 'paused' | 'finished'; reason: string };
  level: { char: number | null; area: number | null; diff: string; state: LevelState; recommended: string };
  opacity: number;
}

export interface TimerRun {
  id: string;
  startedAt: string;
  acts: number[];
  finished: boolean;
}

export interface PersistedState {
  guide: { stepId: string | null };
  timer: {
    run: TimerRun | null;
    currentAct: number;
    manualPause: boolean;
  };
  history: TimerRun[];
}
