import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { TPipe } from '../../core/i18n/i18n';
import { CraftDataService } from '../../core/craft/craft-data.service';
import { ToolsService } from '../../core/tools.service';
import { IconComponent } from '../../shared/icon.component';
import { ComingSoonComponent } from '../coming-soon/coming-soon.component';
import { MacrosComponent } from '../macros/macros.component';
import { AlarmsComponent } from './alarms.component';
import { CraftComponent } from './craft/craft.component';
import { LiveSearchComponent } from './live-search.component';
import { NotesComponent } from './notes.component';
import { TradesComponent } from './trades.component';

type Tab = 'alarm' | 'notes' | 'trades' | 'live' | 'macros' | 'craft' | 'profit';
const TAB_IDS: Tab[] = ['macros', 'craft', 'profit', 'alarm', 'notes', 'trades', 'live'];

/** Aba Ferramentas: menu lateral (como em Configurações) com Macros, Craft, Profit Calculator, Alarmes, Notas, Trocas e Busca ao vivo. Abre numa delas com ?tab=live etc. */
@Component({
  selector: 'app-tools',
  imports: [TPipe, IconComponent, AlarmsComponent, CraftComponent, NotesComponent, TradesComponent, LiveSearchComponent, MacrosComponent, ComingSoonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tools.component.html',
  styleUrl: './tools.component.scss',
})
export class ToolsComponent {
  /** Instancia o serviço aqui também para os alarmes aparecerem no cartão da aba. */
  protected tools = inject(ToolsService);

  protected readonly tab = signal<Tab>('macros');
  protected readonly tabs: { id: Tab; icon: string; title: string }[] = [
    { id: 'macros', icon: 'chat', title: 'tools.tab.macros' },
    { id: 'craft', icon: 'hammer', title: 'tools.tab.craft' },
    { id: 'profit', icon: 'spark', title: 'tools.tab.profit' },
    { id: 'alarm', icon: 'timer', title: 'tools.tab.alarm' },
    { id: 'notes', icon: 'book', title: 'tools.tab.notes' },
    { id: 'trades', icon: 'swap', title: 'tools.tab.trades' },
    { id: 'live', icon: 'bolt', title: 'tools.tab.live' },
  ];

  constructor() {
    // Ícones e preços do Craft começam a chegar assim que a aba Ferramentas abre (o Craft costuma ser a próxima aba).
    inject(CraftDataService).loadPrices();
    inject(ActivatedRoute)
      .queryParamMap.pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe((p) => {
        const t = p.get('tab') as Tab | null;
        if (t && TAB_IDS.includes(t)) this.tab.set(t);
      });
  }
}
