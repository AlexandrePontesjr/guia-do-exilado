import { Injectable, computed, effect, inject } from '@angular/core';
import { bridge } from './bridge';
import { I18n } from './i18n/i18n';
import type { WidgetSnapshot } from './models';
import { ToolsService, clock } from './tools.service';

/**
 * A janela principal é a dona dos alarmes e das notas; esta classe publica o que os overlays
 * (alarme e notas fixas) mostram e executa os botões deles (pausar, parar, fechar...).
 */
@Injectable({ providedIn: 'root' })
export class WidgetSyncService {
  private tools = inject(ToolsService);
  private i18n = inject(I18n);

  /** Só muda quando o texto muda (o relógio interno atualiza 4x por segundo). */
  private readonly snapshot = computed<WidgetSnapshot>(
    () => ({
      alarmOverlay: this.tools.overlay() && !this.tools.overlayClosed(),
      alarms: this.tools.alarms().map((a) => {
        const left = this.tools.leftOf(a);
        return {
          id: a.id,
          label: a.label || clock(a.total),
          time: a.state === 'ringing' ? this.i18n.t('tools.done') : clock(left),
          state: a.state,
          pct: a.state === 'ringing' ? 100 : a.total ? Math.round(100 - (left / a.total) * 100) : 0,
        };
      }),
      notes: this.tools
        .notes()
        .filter((n) => n.pinned)
        .map((n) => ({ id: n.id, title: n.title.trim() || n.text.trim().split('\n')[0].slice(0, 40), text: n.title.trim() ? n.text : '', icon: n.icon || 'edit', tasks: n.tasks ?? [] })),
    }),
    { equal: (x, y) => JSON.stringify(x) === JSON.stringify(y) },
  );

  constructor() {
    effect(() => bridge.widgets.sendState(this.snapshot()));
    bridge.widgets.onRequestState(() => bridge.widgets.sendState(this.snapshot()));
    bridge.widgets.onCommand((cmd) => {
      switch (cmd.type) {
        case 'alarm-pause':
          this.tools.pauseAlarm(cmd.id);
          break;
        case 'alarm-resume':
          this.tools.resumeAlarm(cmd.id);
          break;
        case 'alarm-restart':
          this.tools.restartAlarm(cmd.id);
          break;
        case 'alarm-remove':
          this.tools.removeAlarm(cmd.id);
          break;
        case 'alarm-silence':
          this.tools.dismissRinging();
          break;
        case 'alarm-close':
          this.tools.overlayClosed.set(true);
          break;
        case 'note-close':
          this.tools.unpinAll();
          break;
        case 'note-unpin':
          this.tools.togglePin(cmd.id);
          break;
        case 'note-task':
          this.tools.toggleTask(cmd.id, cmd.taskId);
          break;
      }
    });
  }
}
