import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { bridge } from '../../core/bridge';
import { GuideEngine } from '../../core/guide-engine.service';
import { I18n, TPipe } from '../../core/i18n/i18n';
import { TimerService, TIMER_ACTS, formatSeconds } from '../../core/timer.service';
import { IconComponent } from '../../shared/icon.component';

/** Página Atos: progresso de cada ato e cronômetro da campanha (Total/Ato, CSV). */
@Component({
  selector: 'app-acts',
  imports: [TPipe, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './acts.component.html',
  styleUrl: './acts.component.scss',
})
export class ActsComponent {
  protected guide = inject(GuideEngine);
  protected timer = inject(TimerService);
  protected i18n = inject(I18n);
  private router = inject(Router);
  protected readonly toast = signal('');

  protected readonly cards = computed(() => {
    const all = this.guide.steps();
    const cur = this.guide.index();
    const run = this.timer.run();
    return this.guide.acts().map((act) => {
      const steps = all.filter((s) => s.act === act);
      const done = steps.filter((s) => all.indexOf(s) < cur).length;
      const secs = act <= TIMER_ACTS ? (run?.acts[act - 1] ?? 0) : 0;
      return {
        act,
        total: steps.length,
        done,
        pct: steps.length ? (done / steps.length) * 100 : 0,
        current: this.guide.currentAct() === act,
        time: secs > 0 ? formatSeconds(secs) : '—',
        draft: steps.some((s) => s.draft),
      };
    });
  });

  protected open(act: number): void {
    this.guide.goToAct(act);
    void this.router.navigateByUrl('/campanha');
  }

  protected resetTimer(): void {
    if (confirm(this.i18n.t('timer.resetConfirm'))) this.timer.reset();
  }

  protected async exportCsv(): Promise<void> {
    const file = await this.timer.exportCsv();
    this.toast.set(this.i18n.t('timer.saved', { file }));
    setTimeout(() => this.toast.set(''), 3500);
  }

  protected openFolder(): void {
    void bridge.files.openExports();
  }
}
