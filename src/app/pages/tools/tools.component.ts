import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { TPipe } from '../../core/i18n/i18n';
import { ToolsService } from '../../core/tools.service';
import { IconComponent } from '../../shared/icon.component';
import { ComingSoonComponent } from '../coming-soon/coming-soon.component';
import { MacrosComponent } from '../macros/macros.component';
import { AlarmsComponent } from './alarms.component';
import { NotesComponent } from './notes.component';
import { TradesComponent } from './trades.component';

type Tab = 'alarm' | 'notes' | 'trades' | 'macros' | 'craft' | 'profit';
const TAB_IDS: Tab[] = ['alarm', 'notes', 'trades', 'macros', 'craft', 'profit'];

/** Aba Ferramentas: Alarmes, Notas (diário), Trocas, Macros, Craft e Profit Calculator. Abre numa delas com ?tab=macros etc. */
@Component({
  selector: 'app-tools',
  imports: [TPipe, IconComponent, AlarmsComponent, NotesComponent, TradesComponent, MacrosComponent, ComingSoonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tools.component.html',
  styleUrl: './tools.component.scss',
})
export class ToolsComponent {
  /** Instancia o serviço aqui também para os alarmes aparecerem no cartão da aba. */
  protected tools = inject(ToolsService);

  protected readonly tab = signal<Tab>('alarm');
  protected readonly tabs: { id: Tab; icon: string; title: string; sub: string }[] = [
    { id: 'alarm', icon: 'timer', title: 'tools.tab.alarm', sub: 'tools.tab.alarm.d' },
    { id: 'notes', icon: 'book', title: 'tools.tab.notes', sub: 'tools.tab.notes.d' },
    { id: 'trades', icon: 'swap', title: 'tools.tab.trades', sub: 'tools.tab.trades.d' },
    { id: 'macros', icon: 'chat', title: 'tools.tab.macros', sub: 'tools.tab.macros.d' },
    { id: 'craft', icon: 'hammer', title: 'tools.tab.craft', sub: 'tools.tab.soon' },
    { id: 'profit', icon: 'spark', title: 'tools.tab.profit', sub: 'tools.tab.soon' },
  ];

  constructor() {
    inject(ActivatedRoute)
      .queryParamMap.pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe((p) => {
        const t = p.get('tab') as Tab | null;
        if (t && TAB_IDS.includes(t)) this.tab.set(t);
      });
  }
}
