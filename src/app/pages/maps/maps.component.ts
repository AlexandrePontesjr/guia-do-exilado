import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { bridge } from '../../core/bridge';
import { ConfigService } from '../../core/config.service';
import { DataService } from '../../core/data.service';
import { I18n, TPipe } from '../../core/i18n/i18n';
import { FARM_PRESETS, MapInfoService, RANK_COUNT } from '../../core/map-info.service';
import { MAP_MOD_TYPES, MapModType } from '../../core/map-mods-pt';
import { FindMode, MAP_PROPS, SEARCH_LIMIT } from '../../core/map-regex';

type SearchMode = 'avoid' | 'find' | 'combine';

/**
 * Página Mapas: perigo (0–4) e interesse (estrelas) de cada modificador de waystone,
 * perfis de build e de farm, e a busca do jogo para filtrar muitos waystones de uma vez.
 */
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
  protected readonly types = MAP_MOD_TYPES;
  protected readonly limit = SEARCH_LIMIT;
  protected readonly props = MAP_PROPS;
  protected readonly presets = FARM_PRESETS;

  protected readonly filter = signal('');
  protected readonly tab = signal<MapModType | 'all'>('all');
  protected readonly onlyBad = signal(false);
  protected readonly rankFilter = signal<number | null>(null);
  protected readonly interestFilter = signal<number | null>(null);
  /** Mods de versões antigas (não rolam mais nos waystones atuais). */
  protected readonly showLegacy = signal(false);

  protected readonly mode = signal<SearchMode>('combine');
  protected readonly avoidMin = signal(4);
  protected readonly findMode = signal<FindMode>('any');

  protected readonly toast = signal('');
  /** Formulário aberto no painel de perfis: novo/importar, de build ou de farm. */
  protected readonly form = signal<{ kind: 'build' | 'farm'; action: 'new' | 'import'; text: string; preset: string } | null>(null);

  private readonly all = computed(() => {
    this.cfg.config(); // recalcula quando notas e estrelas mudam
    return this.data.mapMods().filter((m) => this.showLegacy() || !m.legacy).map((m) => ({
      ...m,
      label: this.maps.label(m.id),
      example: m.patterns[0]?.join(' / ') ?? '',
      rank: this.maps.rank(m.id),
      interest: this.maps.interest(m.id),
    }));
  });

  protected readonly counts = computed(() => this.ranks.map((r) => this.all().filter((m) => !m.prop && m.rank === r).length));
  protected readonly interestCounts = computed(() => [1, 2].map((v) => this.all().filter((m) => m.interest === v).length));

  protected readonly rows = computed(() => {
    const q = this.filter().trim().toLowerCase();
    const tab = this.tab();
    const rf = this.rankFilter();
    const inf = this.interestFilter();
    return this.all().filter(
      (m) =>
        (tab === 'all' || m.type === tab) &&
        (!this.onlyBad() || (!m.prop && m.rank >= 3)) &&
        (rf === null || (!m.prop && m.rank === rf)) &&
        (inf === null || m.interest === inf) &&
        (!q || m.label.toLowerCase().includes(q) || m.example.toLowerCase().includes(q)),
    );
  });

  protected readonly search = computed(() => {
    this.cfg.config();
    return this.maps.search(this.mode(), this.avoidMin(), this.findMode());
  });

  /** Frase que explica a busca em português (ex.: "pelo menos um dos 5 desejados, sem 2 indesejados"). */
  protected readonly summary = computed(() => {
    const s = this.search();
    const parts: string[] = [];
    if (s.wantUsed.length)
      parts.push(this.i18n.t(this.findMode() === 'all' ? 'map.sum.all' : 'map.sum.any', { n: s.wantUsed.length }));
    if (s.avoidUsed.length) parts.push(this.i18n.t('map.sum.avoid', { n: s.avoidUsed.length }));
    return parts.length ? this.i18n.t('map.sum.prefix') + ' ' + parts.join('; ') + '.' : '';
  });

  protected typeLabel(t: string): string {
    return this.i18n.t('map.type.' + t);
  }

  protected propLabel(key: string): string {
    return this.i18n.t('map.prop.' + key);
  }

  protected modLabels(ids: string[]): string[] {
    return ids.map((id) => this.maps.label(id));
  }

  protected stars(v: number): string {
    return v === 2 ? '★★' : v === 1 ? '★' : '☆';
  }

  protected toggleRank(r: number): void {
    this.interestFilter.set(null);
    this.rankFilter.set(this.rankFilter() === r ? null : r);
  }

  protected toggleInterest(v: number): void {
    this.rankFilter.set(null);
    this.interestFilter.set(this.interestFilter() === v ? null : v);
  }

  protected opt(key: 'enabled' | 'compact' | 'hideNeutral', ev: Event): void {
    this.cfg.patch('mapInfo', { [key]: (ev.target as HTMLInputElement).checked });
  }

  /** Mínimo da propriedade (ex.: raridade >= 50%). Dar um mínimo já marca a estrela. */
  protected setMin(id: string, key: string, ev: Event): void {
    const v = Number((ev.target as HTMLInputElement).value) || 0;
    this.maps.setMin(key, v);
    if (v > 0 && !this.maps.interest(id)) this.maps.setInterest(id, 1);
  }

  protected reset(): void {
    if (confirm(this.i18n.t('map.resetConfirm'))) this.maps.resetAll();
  }

  /* ---- Perfis ---- */

  protected openForm(kind: 'build' | 'farm', action: 'new' | 'import'): void {
    this.form.set({ kind, action, text: '', preset: 'currency' });
  }

  protected patchForm(p: Partial<{ text: string; preset: string }>): void {
    const f = this.form();
    if (f) this.form.set({ ...f, ...p });
  }

  protected submitForm(): void {
    const f = this.form();
    if (!f) return;
    if (f.action === 'new') {
      if (!f.text.trim()) return;
      if (f.kind === 'build') this.maps.createProfile(f.text);
      else this.maps.createFarm(f.text, f.preset);
      this.form.set(null);
      return;
    }
    const name = f.kind === 'build' ? this.maps.importProfile(f.text) : this.maps.importFarm(f.text);
    this.flash(name ? this.i18n.t('map.profile.imported', { name }) : this.i18n.t('map.profile.importBad'));
    if (name) this.form.set(null);
  }

  protected deleteProfile(kind: 'build' | 'farm'): void {
    const mi = this.cfg.config().mapInfo;
    const name = kind === 'build' ? mi.profile : mi.farmProfile;
    if (!confirm(this.i18n.t('map.profile.deleteConfirm', { name }))) return;
    if (kind === 'build') this.maps.deleteProfile();
    else this.maps.deleteFarm();
  }

  protected async exportProfile(kind: 'build' | 'farm'): Promise<void> {
    await bridge.clipboard.write(kind === 'build' ? this.maps.exportProfile() : this.maps.exportFarm());
    this.flash(this.i18n.t('map.profile.exported'));
  }

  protected async copySearch(): Promise<void> {
    const s = this.search();
    if (!s.text) return;
    await bridge.clipboard.write(s.text);
    this.flash(this.i18n.t('regex.copied'));
  }

  private flash(msg: string): void {
    this.toast.set(msg);
    setTimeout(() => this.toast.set(''), 3000);
  }
}
