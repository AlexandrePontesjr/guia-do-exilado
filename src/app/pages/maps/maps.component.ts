import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ConfigService } from '../../core/config.service';
import { DataService } from '../../core/data.service';
import { I18n, TPipe } from '../../core/i18n/i18n';
import { MapInfoService, RANK_COUNT } from '../../core/map-info.service';
import { MAP_MOD_LABELS, MAP_MOD_TYPES } from '../../core/map-mods-pt';

/** Página Mapas: nota (0–4) e visibilidade de cada modificador de waystone. */
@Component({
  selector: 'app-maps',
  imports: [TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './maps.component.html',
  styleUrl: './maps.component.scss',
})
export class MapsComponent {
  private data = inject(DataService);
  protected maps = inject(MapInfoService);
  protected cfg = inject(ConfigService);
  private i18n = inject(I18n);

  protected readonly ranks = Array.from({ length: RANK_COUNT }, (_, i) => i);
  protected readonly filter = signal('');

  protected readonly groups = computed(() => {
    this.cfg.config(); // recalcula quando notas mudam
    const q = this.filter().trim().toLowerCase();
    const mods = this.data
      .mapMods()
      .map((m) => ({ ...m, label: MAP_MOD_LABELS[m.id] ?? m.id, example: m.patterns[0]?.join(' / ') ?? '' }))
      .filter((m) => !q || m.label.toLowerCase().includes(q) || m.example.toLowerCase().includes(q));
    return MAP_MOD_TYPES.map((type) => ({ type, mods: mods.filter((m) => m.type === type) })).filter((g) => g.mods.length);
  });

  protected toggleEnabled(ev: Event): void {
    this.cfg.patch('mapInfo', { enabled: (ev.target as HTMLInputElement).checked });
  }

  protected reset(): void {
    if (confirm(this.i18n.t('map.resetConfirm'))) this.maps.resetAll();
  }
}
