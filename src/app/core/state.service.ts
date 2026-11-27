import { Injectable } from '@angular/core';
import { bridge } from './bridge';
import type { PersistedState } from './models';

const EMPTY: PersistedState = {
  guide: { stepId: null },
  timer: { run: null, currentAct: 1, manualPause: false },
  history: [],
};

/** Guarda progresso do guia e do cronômetro em state.json (com escrita agrupada). */
@Injectable({ providedIn: 'root' })
export class StateService {
  private data: PersistedState = structuredClone(EMPTY);
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  async load(): Promise<PersistedState> {
    addEventListener('beforeunload', () => void bridge.state.set(this.data));
    const s = await bridge.state.get();
    this.data = {
      guide: { ...EMPTY.guide, ...(s?.guide ?? {}) },
      timer: { ...EMPTY.timer, ...(s?.timer ?? {}) },
      history: s?.history ?? [],
    };
    return this.data;
  }

  get(): PersistedState {
    return this.data;
  }

  update(fn: (s: PersistedState) => void, immediate = false): void {
    fn(this.data);
    if (immediate) {
      if (this.saveTimer) clearTimeout(this.saveTimer);
      this.saveTimer = null;
      void bridge.state.set(this.data);
      return;
    }
    // Agrupa escritas: no máximo uma a cada ~5 s enquanto o cronômetro roda.
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      void bridge.state.set(this.data);
    }, 5000);
  }
}
