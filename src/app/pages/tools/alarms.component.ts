import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TPipe } from '../../core/i18n/i18n';
import { Alarm, AlarmPreset, PRESET_ICONS, ToolsService, clock } from '../../core/tools.service';
import { IconComponent } from '../../shared/icon.component';

const MAX_MIN = 999;

/** Duração curta: "5 min", "1 h", "1 h 30", "45 s". */
function short(secs: number): string {
  if (secs < 60) return `${secs} s`;
  const m = Math.round(secs / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} h ${r}` : `${h} h`;
}

/**
 * Alarmes: seletor de tempo com relógio, alarmes ativos, cronômetro (cartão próprio) e alarmes salvos.
 * Tudo local; o aviso toca com som e aparece num overlay por cima do jogo (opcional).
 */
@Component({
  selector: 'app-alarms',
  imports: [TPipe, FormsModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './alarms.component.html',
  styleUrl: './alarms.component.scss',
})
export class AlarmsComponent {
  protected tools = inject(ToolsService);

  protected readonly quick = [1, 5, 10, 15, 30];
  protected readonly icons = PRESET_ICONS;
  protected readonly minutes = signal(5);
  protected readonly seconds = signal(0);
  protected readonly label = signal('');
  protected readonly total = computed(() => this.minutes() * 60 + this.seconds());

  /** Texto do relógio: mm:ss (ou mmm:ss acima de 99 minutos). */
  protected readonly face = computed(() => `${String(this.minutes()).padStart(2, '0')}:${String(this.seconds()).padStart(2, '0')}`);

  /** Arco do relógio: a duração escolhida em relação a 1 hora (máximo). */
  protected readonly dash = computed(() => {
    const full = 2 * Math.PI * 82;
    const frac = Math.min(1, this.total() / 3600);
    return `${(full * frac).toFixed(1)} ${full.toFixed(1)}`;
  });

  /** Editor de alarmes salvos: 'new', o id de um existente ou null (fechado). */
  protected readonly editing = signal<string | null>(null);
  protected readonly draft = signal<{ label: string; min: number; icon: string }>({ label: '', min: 5, icon: 'timer' });

  protected clock = clock;
  protected short = short;

  protected setQuick(m: number): void {
    this.minutes.set(m);
    this.seconds.set(0);
  }

  protected stepMin(d: number): void {
    this.minutes.set(Math.min(MAX_MIN, Math.max(0, this.minutes() + d)));
  }

  protected stepSec(d: number): void {
    let s = this.seconds() + d;
    let m = this.minutes();
    if (s >= 60) {
      s -= 60;
      m += 1;
    } else if (s < 0) {
      if (m > 0) {
        s += 60;
        m -= 1;
      } else s = 0;
    }
    this.minutes.set(Math.min(MAX_MIN, m));
    this.seconds.set(s);
  }

  /** Roda o mouse sobre o relógio para ajustar os minutos. */
  protected wheel(ev: WheelEvent): void {
    ev.preventDefault();
    this.stepMin(ev.deltaY < 0 ? 1 : -1);
  }

  protected setMin(v: unknown): void {
    this.minutes.set(Math.min(MAX_MIN, Math.max(0, Math.floor(+(v as number) || 0))));
  }

  protected setSec(v: unknown): void {
    this.seconds.set(Math.min(59, Math.max(0, Math.floor(+(v as number) || 0))));
  }

  protected start(): void {
    this.tools.addAlarm(this.total() * 1000, this.label());
    this.label.set('');
  }

  /** Guarda o tempo e o nome atuais como alarme salvo. */
  protected saveCurrent(): void {
    if (this.total() < 1) return;
    this.tools.savePreset({ label: this.label(), secs: this.total(), icon: 'timer' });
  }

  protected left(a: Alarm): number {
    return this.tools.leftOf(a);
  }

  protected pct(a: Alarm): number {
    return a.state === 'ringing' ? 100 : a.total ? 100 - (this.left(a) / a.total) * 100 : 0;
  }

  /* ---- alarmes salvos ---- */

  protected newPreset(): void {
    this.draft.set({ label: '', min: 5, icon: 'timer' });
    this.editing.set('new');
  }

  protected editPreset(p: AlarmPreset): void {
    this.draft.set({ label: this.tools.presetLabel(p), min: Math.max(1, Math.round(p.secs / 60)), icon: p.icon });
    this.editing.set(p.id);
  }

  protected patchDraft(patch: Partial<{ label: string; min: number; icon: string }>): void {
    this.draft.update((d) => ({ ...d, ...patch }));
  }

  protected savePreset(): void {
    const d = this.draft();
    const id = this.editing();
    this.tools.savePreset({ id: id && id !== 'new' ? id : undefined, label: d.label, secs: Math.max(1, d.min) * 60, icon: d.icon });
    this.editing.set(null);
  }
}
