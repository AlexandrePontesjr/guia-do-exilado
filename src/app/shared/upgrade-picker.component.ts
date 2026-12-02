import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { I18n, TPipe } from '../core/i18n/i18n';
import type { ParsedItem } from '../core/item-parser';
import { TRADE_CATEGORIES, type DetailedLiveRequest } from '../core/live-search.service';
import type { PricePlan } from '../core/price/price-build';
import { PriceDataService } from '../core/price/price-data.service';
import {
  CLASS_TO_CATEGORY,
  DEFENCE_TAGS,
  UPGRADE_PROFILES,
  buildUpgradeRequest,
  detectDefenceTags,
  detectUpgradeProfile,
  type DefenceTag,
  type UpgradeElement,
  type UpgradeProfileId,
} from '../core/price/upgrade-profiles';
import { IconComponent } from './icon.component';
import { SelectComponent, type SelectOption } from './select.component';

const CHIP_ICONS: Record<string, string> = {
  any: 'spark',
  fire: 'flame',
  cold: 'gem',
  lightning: 'bolt',
  chaos: 'skull',
  phys: 'sword',
  life: 'heart',
  resists: 'shield',
  es: 'diamond',
  ev: 'hood',
  ar: 'shirt',
  speed: 'steps',
};

@Component({
  selector: 'app-upgrade-picker',
  imports: [TPipe, FormsModule, IconComponent, SelectComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './upgrade-picker.component.html',
  styleUrl: './upgrade-picker.component.scss',
})
export class UpgradePickerComponent {
  private data = inject(PriceDataService);
  private i18n = inject(I18n);

  readonly item = input<ParsedItem | null>(null);
  readonly plan = input<PricePlan | null>(null);
  readonly league = input('');
  readonly category = input('');
  readonly defaultCurrency = input('');
  readonly defaultMaxPrice = input<number | null>(null);
  readonly showPrice = input(false);
  readonly showCancel = input(false);
  readonly canClearItem = input(false);
  readonly actionLabel = input('upgrade.searchBtn');

  readonly picked = output<DetailedLiveRequest>();
  readonly cancelled = output<void>();
  readonly clearItem = output<void>();
  readonly inputFocus = output<void>();
  readonly inputBlur = output<void>();

  protected readonly profiles = UPGRADE_PROFILES;
  protected readonly profileId = signal<UpgradeProfileId>('auto');
  protected readonly element = signal<UpgradeElement>('any');
  protected readonly defenceTags = signal<DefenceTag[]>(['life', 'resists']);
  protected readonly pickedCategory = signal('');
  protected readonly includeCurrentMods = signal(true);
  protected readonly useCurrentAsMin = signal(true);
  protected readonly ignoreCorrupted = signal(true);
  protected readonly maxPrice = signal<number | null>(null);
  protected readonly currency = signal('');
  protected readonly busy = signal(false);

  protected readonly hasRefItem = computed(() => !!(this.item() || this.plan()));

  protected readonly effectiveCategory = computed(() => {
    const it = this.item();
    const pl = this.plan();
    return this.hasRefItem()
      ? pl?.category || (it ? CLASS_TO_CATEGORY[it.itemClass] : '') || ''
      : this.pickedCategory();
  });

  protected readonly detectedAuto = computed(() =>
    detectUpgradeProfile(this.item(), this.plan(), this.effectiveCategory()),
  );

  protected readonly effectiveProfile = computed(() =>
    this.profileId() === 'auto' ? this.detectedAuto().profileId : this.profileId(),
  );

  protected readonly activeElements = computed<readonly UpgradeElement[]>(() => {
    const eff = this.effectiveProfile();
    const p = this.profiles.find((x) => x.id === eff);
    return p?.elements ?? [];
  });

  protected readonly showDefenceTags = computed(() => this.effectiveProfile() === 'defence');

  protected readonly visibleDefenceTags = computed<readonly DefenceTag[]>(() => {
    const cat = this.effectiveCategory();
    return DEFENCE_TAGS.filter((t) => t !== 'speed' || cat === 'armour.boots' || !cat);
  });

  protected readonly categoryOptions = computed<SelectOption[]>(() =>
    TRADE_CATEGORIES.map((c) => ({ value: c.value, label: c.value ? c.label : this.i18n.t(c.label) })),
  );

  protected readonly currencyOptions = computed<SelectOption[]>(() => [
    { value: '', label: this.i18n.t('price.currency.any') },
    { value: 'exalted', label: 'Exalted' },
    { value: 'chaos', label: 'Chaos' },
    { value: 'divine', label: 'Divine' },
  ]);

  protected readonly refLabel = computed(() => {
    const pl = this.plan();
    const it = this.item();
    if (pl?.title && pl.subtitle && pl.title !== pl.subtitle) return `${pl.title} (${pl.subtitle})`;
    return pl?.title || it?.name || it?.base || '';
  });

  constructor() {
    effect(() => {
      const cat = this.category();
      if (!this.hasRefItem()) {
        this.pickedCategory.set(cat);
        if (!this.defenceTags().length) this.defenceTags.set(detectDefenceTags(null, null, cat));
      }
    });
    effect(() => {
      this.currency.set(this.defaultCurrency());
    });
    effect(() => {
      this.maxPrice.set(this.defaultMaxPrice());
    });
    effect(() => {
      const it = this.item();
      const pl = this.plan();
      if (it || pl) {
        this.profileId.set('auto');
        const det = detectUpgradeProfile(it, pl, pl?.category || (it ? CLASS_TO_CATEGORY[it.itemClass] : ''));
        this.element.set(det.element ?? 'any');
        this.defenceTags.set(det.defenceTags?.length ? det.defenceTags : detectDefenceTags(it, pl));
      }
    });
  }

  protected chipIcon(key: string): string {
    return CHIP_ICONS[key] ?? 'spark';
  }

  protected hasDefenceTag(tag: DefenceTag): boolean {
    return this.defenceTags().includes(tag);
  }

  protected toggleDefenceTag(tag: DefenceTag): void {
    this.defenceTags.update((cur) => (cur.includes(tag) ? cur.filter((t) => t !== tag) : [...cur, tag]));
  }

  protected onCategoryChange(cat: string): void {
    this.pickedCategory.set(cat);
    if (!this.hasRefItem()) {
      this.defenceTags.set(detectDefenceTags(null, null, cat));
    }
  }

  protected selectProfile(id: UpgradeProfileId): void {
    const prev = this.profileId();
    this.profileId.set(id);
    if (id === 'auto') {
      const det = this.detectedAuto();
      this.element.set(det.element ?? 'any');
      this.defenceTags.set(det.defenceTags?.length ? det.defenceTags : detectDefenceTags(this.item(), this.plan(), this.effectiveCategory()));
      return;
    }
    const def = this.profiles.find((p) => p.id === id);
    if (def?.elements?.length) {
      const candidate = prev === 'auto' ? (this.detectedAuto().element ?? 'any') : this.element();
      this.element.set(def.elements.includes(candidate) ? candidate : 'any');
    } else {
      this.element.set('any');
    }
    if (id === 'defence' && !this.defenceTags().length) {
      this.defenceTags.set(detectDefenceTags(this.item(), this.plan(), this.effectiveCategory()));
    }
  }

  protected async submit(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      await this.data.load().catch(() => null);
      const req = buildUpgradeRequest(
        {
          item: this.item(),
          plan: this.plan(),
          category: this.hasRefItem() ? undefined : this.pickedCategory() || undefined,
          profileId: this.profileId(),
          element: this.activeElements().length ? this.element() : undefined,
          defenceTags: this.showDefenceTags() ? this.defenceTags() : undefined,
          includeCurrentMods: this.hasRefItem() && this.includeCurrentMods(),
          useCurrentAsMin: this.hasRefItem() && this.useCurrentAsMin(),
          ignoreCorrupted: this.ignoreCorrupted(),
          league: this.league(),
          maxPrice: this.maxPrice(),
          currency: this.currency() || undefined,
        },
        this.data,
      );
      this.picked.emit(req);
    } finally {
      this.busy.set(false);
    }
  }
}
