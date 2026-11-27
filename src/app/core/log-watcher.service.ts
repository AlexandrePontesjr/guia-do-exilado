import { Injectable, inject, signal } from '@angular/core';
import { Subject } from 'rxjs';
import { bridge } from './bridge';
import { ConfigService } from './config.service';
import type { EnvInfo, LogAreaEvent, LogEvent, LogLevelEvent } from './models';

/**
 * Recebe do processo principal os eventos do Client.txt (área, nível, login)
 * e o estado do ambiente (foco do jogo, inatividade).
 */
@Injectable({ providedIn: 'root' })
export class LogWatcherService {
  readonly areaId = signal<string | null>(null);
  readonly areaLevel = signal<number | null>(null);
  readonly character = signal<string>('');
  readonly className = signal<string>('');
  readonly level = signal<number | null>(null);
  readonly onLoginScreen = signal(false);
  readonly file = signal<string | null>(null);
  readonly status = signal<'waiting' | 'ok' | 'not-found' | 'error'>('waiting');
  readonly env = signal<EnvInfo>({ focusDetection: false, poeFocused: true, appFocused: true, idleSec: 0 });

  /** Eventos de área "ao vivo" (não inclui a leitura inicial do histórico). */
  readonly areaEntered$ = new Subject<LogAreaEvent>();
  readonly levelUp$ = new Subject<LogLevelEvent>();
  /** Todas as áreas, inclusive a recuperada do histórico ao abrir o app (initial=true). */
  readonly area$ = new Subject<LogAreaEvent>();
  /** Voltou para a tela de login/seleção de personagem. */
  readonly login$ = new Subject<void>();
  /** O personagem morreu: a próxima área é o renascimento, não um avanço na rota. */
  readonly death$ = new Subject<void>();

  private started = false;
  private cfg = inject(ConfigService);

  start(): void {
    if (this.started) return;
    this.started = true;
    bridge.log.onEvent((ev) => this.handle(ev));
    bridge.env.onUpdate((env) => this.env.set(env));
    // Pede ao processo principal para (re)iniciar a leitura agora que estamos ouvindo.
    void bridge.log.restart().then((s) => {
      this.file.set(s.file);
      if (!bridge.isElectron) this.status.set('waiting');
    });
  }

  private handle(ev: LogEvent): void {
    switch (ev.type) {
      case 'status':
        this.file.set(ev.file);
        this.status.set(ev.ok ? 'ok' : ev.error === 'not-found' ? 'not-found' : 'error');
        break;
      case 'area':
        this.areaId.set(ev.areaId);
        this.areaLevel.set(ev.areaLevel);
        this.onLoginScreen.set(false);
        this.area$.next(ev);
        if (!ev.initial) this.areaEntered$.next(ev);
        break;
      case 'level':
        // Sem personagem configurado: segue o primeiro visto e ignora membros do grupo.
        // Um personagem novo (nível ≤ 2) assume o lugar.
        if (!this.cfg.config().log.character && this.character() && ev.character !== this.character() && ev.level > 2 && !ev.initial) break;
        this.character.set(ev.character);
        this.className.set(ev.className);
        this.level.set(ev.level);
        if (!ev.initial) this.levelUp$.next(ev);
        break;
      case 'death':
        // Ignora mortes de outros personagens (grupo) quando já sabemos quem é o nosso.
        if (!ev.initial && (!this.character() || ev.character === this.character())) this.death$.next();
        break;
      case 'login':
        this.onLoginScreen.set(true);
        this.login$.next();
        break;
    }
  }
}
