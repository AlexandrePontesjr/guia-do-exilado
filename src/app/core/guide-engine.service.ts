import { Injectable, computed, inject, signal } from '@angular/core';
import { ConfigService } from './config.service';
import { DataService } from './data.service';
import { LogWatcherService } from './log-watcher.service';
import { StateService } from './state.service';
import type { FlatStep } from './models';

const MANUAL_GRACE_MS = 2000;
const SYNC_LOOKAHEAD = 8;

/**
 * GuideEngine — páginas do guia, condições (league start / opcionais),
 * avanço automático pelo areaID do log e progresso persistido.
 */
@Injectable({ providedIn: 'root' })
export class GuideEngine {
  private data = inject(DataService);
  private cfg = inject(ConfigService);
  private log = inject(LogWatcherService);
  private state = inject(StateService);

  private readonly currentId = signal<string | null>(null);
  private lastManual = 0;
  /** Permite voltar para um ato anterior (abriu o app ou trocou de personagem). */
  private allowBackward = true;
  /** Depois de morrer, a próxima área é só o renascimento (cidade ou checkpoint). */
  private respawnPending = 0;
  /** Última área vista: o jogo regenera a mesma área ao "Respawn at checkpoint" e ao recarregar. */
  private lastAreaId: string | null = null;

  /** Passos visíveis segundo as configurações atuais. */
  readonly steps = computed<FlatStep[]>(() => {
    const g = this.cfg.config().guide;
    return this.data.allSteps().filter((s) => {
      const tags = s.tags ?? [];
      if (tags.includes('optional') && !g.showOptionals) return false;
      if (tags.includes('leaguestart') && !g.leagueStart) return false;
      if (tags.includes('twink') && g.leagueStart) return false;
      return true;
    });
  });

  readonly index = computed(() => {
    const steps = this.steps();
    if (!steps.length) return -1;
    const id = this.currentId();
    if (!id) return 0;
    const i = steps.findIndex((s) => s.id === id);
    if (i >= 0) return i;
    // O passo atual foi ocultado por um filtro: usa o próximo visível na ordem original.
    const all = this.data.allSteps();
    const pos = all.findIndex((s) => s.id === id);
    const visible = new Set(steps.map((s) => s.id));
    for (let k = pos + 1; k < all.length; k++) {
      if (visible.has(all[k].id)) return steps.findIndex((s) => s.id === all[k].id);
    }
    return steps.length - 1;
  });

  readonly current = computed<FlatStep | null>(() => this.steps()[this.index()] ?? null);
  readonly currentAct = computed(() => this.current()?.act ?? 1);
  readonly hasPrev = computed(() => this.index() > 0);
  readonly hasNext = computed(() => this.index() < this.steps().length - 1);
  readonly isLast = computed(() => this.index() === this.steps().length - 1);

  readonly actSteps = computed(() => {
    const act = this.currentAct();
    return this.steps().filter((s) => s.act === act);
  });

  readonly acts = computed(() => [...new Set(this.data.allSteps().map((s) => s.act))].sort((a, b) => a - b));

  stepsOfAct(act: number): FlatStep[] {
    return this.steps().filter((s) => s.act === act);
  }

  init(): void {
    this.currentId.set(this.state.get().guide.stepId);
    this.log.area$.subscribe((ev) => this.onArea(ev.areaId, ev.initial));
    this.log.login$.subscribe(() => {
      // Voltou à seleção de personagem: o próximo pode estar em outro ponto da campanha.
      this.allowBackward = true;
      this.respawnPending = 0;
      this.lastAreaId = null;
    });
    this.log.death$.subscribe(() => (this.respawnPending = Date.now()));
  }

  next(manual = true): void {
    if (!this.hasNext()) return;
    this.setIndex(this.index() + 1, manual);
  }

  prev(): void {
    if (!this.hasPrev()) return;
    this.setIndex(this.index() - 1, true);
  }

  goTo(id: string): void {
    const i = this.steps().findIndex((s) => s.id === id);
    if (i >= 0) this.setIndex(i, true);
  }

  goToAct(act: number): void {
    const first = this.steps().find((s) => s.act === act);
    if (first) this.goTo(first.id);
  }

  reset(): void {
    this.setIndex(0, true);
  }

  private setIndex(i: number, manual: boolean): void {
    const step = this.steps()[i];
    if (!step) return;
    if (manual) this.lastManual = Date.now();
    this.currentId.set(step.id);
    this.state.update((s) => (s.guide.stepId = step.id), true);
  }

  /** Chamado a cada área vinda do log (initial = recuperada do histórico ao abrir o app). */
  private onArea(areaId: string, initial: boolean): void {
    const prevArea = this.lastAreaId;
    this.lastAreaId = areaId;
    // Renascimento após morte (até 5 min depois): não conta como entrar no destino.
    if (!initial && this.respawnPending && Date.now() - this.respawnPending < 5 * 60 * 1000) {
      this.respawnPending = 0;
      return;
    }
    this.respawnPending = 0;
    const backward = this.allowBackward || initial;
    this.allowBackward = false;
    // Mesma área de novo (Respawn at checkpoint, recarga): o jogador não foi a lugar nenhum.
    if (!initial && prevArea === areaId) return;
    if (!this.cfg.config().guide.autoAdvance) return;
    if (!initial && Date.now() - this.lastManual < MANUAL_GRACE_MS) return;
    const cur = this.current();
    if (!cur) return;

    if (!initial && cur.target && cur.target === areaId) {
      this.next(false);
      return;
    }

    // Personagem em outro ato (ex.: logou num boneco que já está no Ato 3): pula para esse ato.
    // Para trás só ao abrir o app ou depois de um login, para não desfazer o progresso
    // quando o jogador volta de waypoint a um ato anterior.
    const act = this.data.actOf(areaId);
    if (act && act <= 7 && act !== cur.act && (act > cur.act || backward)) {
      const steps = this.steps();
      let k = steps.findIndex((s) => s.act === act && s.area === areaId);
      if (k < 0) k = steps.findIndex((s) => s.act === act);
      if (k >= 0) this.setIndex(k, false);
      return;
    }
    // Outro personagem no mesmo ato: se a área não tem relação com o passo atual, vai ao passo dela.
    if (act && act === cur.act && backward && !this.data.isTown(areaId) && cur.area !== areaId && cur.target !== areaId) {
      const k = this.steps().findIndex((s) => s.act === act && s.area === areaId);
      if (k >= 0) {
        this.setIndex(k, false);
        return;
      }
    }
    if (initial) return;

    // Sincroniza se o jogador pulou etapas: procura à frente um passo que acontece nesta área.
    // Cidades/hideout são ignoradas, pois o jogador volta a elas o tempo todo.
    if (this.data.isTown(areaId) || cur.area === areaId) return;
    const steps = this.steps();
    const start = this.index();
    for (let k = start + 1; k < Math.min(steps.length, start + 1 + SYNC_LOOKAHEAD); k++) {
      if (steps[k].area === areaId) {
        this.setIndex(k, false);
        return;
      }
    }
  }
}
