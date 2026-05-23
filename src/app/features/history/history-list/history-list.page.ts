import { Component, ChangeDetectionStrategy, signal, computed, inject } from '@angular/core';
import { ViewWillEnter } from '@ionic/angular';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import {
  IonContent, IonRefresher, IonRefresherContent,
  IonList, IonItem, IonLabel, IonNote, IonChip,
  IonButton, IonIcon, IonInput,
  IonInfiniteScroll, IonInfiniteScrollContent,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { timeOutline } from 'ionicons/icons';
import { AppHeaderComponent } from '../../../shared/components/app-header/app-header.component';
import { SkeletonLoaderComponent } from '../../../shared/components/skeleton-loader/skeleton-loader.component';
import { TrafficLightComponent } from '../../dashboard/traffic-light/traffic-light.component';
import { HistoryService } from '../history.service';
import { NotificationService } from '../../../core/notifications/notification.service';
import { HistoryItem } from '../history.types';
import { StressLevel } from '../../analysis/analysis.types';

const STRESS_LABELS: Record<string, string> = {
  Low: 'Estrés bajo', Moderate: 'Estrés moderado', High: 'Estrés alto',
};
const LIMIT = 10;

@Component({
  selector: 'app-history-list',
  templateUrl: './history-list.page.html',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink, DatePipe,
    IonContent, IonRefresher, IonRefresherContent,
    IonList, IonItem, IonLabel, IonNote, IonChip,
    IonButton, IonIcon, IonInput,
    IonInfiniteScroll, IonInfiniteScrollContent,
    AppHeaderComponent, SkeletonLoaderComponent, TrafficLightComponent,
  ],
  styles: [`
    .filters { padding-bottom: 8px; }
    .tag-chips { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 8px; }
    ion-chip.active { --background: var(--ion-color-primary); --color: #fff; }
    .date-row { display: flex; gap: 8px; }
    .date-item { flex: 1; --padding-start: 0; --inner-padding-end: 0; }
    .tl-mini { transform: scale(0.6); transform-origin: center; width: 36px; }
    .item-tags { font-size: 11px; color: var(--ion-color-medium); }
    .confidence { font-size: 12px; font-weight: 600; color: var(--ion-color-medium); align-self: center; }
    .empty-state { padding-top: 48px; }
    .empty-icon { font-size: 56px; color: var(--ion-color-light-shade); display: block; margin: 0 auto 16px; }
    .empty-state h3 { font-size: 18px; font-weight: 600; margin: 0 0 8px; }
    .empty-state p  { font-size: 14px; color: var(--ion-color-medium); margin: 0 0 20px; }
  `],
})
export class HistoryListPage implements ViewWillEnter {
  private readonly historyService  = inject(HistoryService);
  private readonly notification    = inject(NotificationService);

  readonly items        = signal<HistoryItem[]>([]);
  readonly isLoading    = signal(true);
  readonly hasMore      = signal(true);
  readonly selectedTags = signal<string[]>([]);
  readonly dateFrom     = signal('');
  readonly dateTo       = signal('');

  readonly availableTags = computed((): string[] => {
    const all = this.items().reduce((acc: string[], item) => [...acc, ...(item.tags ?? [])], []);
    return [...new Set(all)];
  });

  readonly hasFilters = computed(() =>
    this.selectedTags().length > 0 || !!this.dateFrom() || !!this.dateTo()
  );

  private page = 1;

  constructor() { addIcons({ timeOutline }); }

  async ionViewWillEnter(): Promise<void> {
    await this.historyService.invalidateSummary();
    await this.load(true);
  }

  async onRefresh(event: Event): Promise<void> {
    await this.load(true);
    (event.target as HTMLIonRefresherElement).complete();
  }

  async loadMore(event: Event): Promise<void> {
    await this.load(false);
    (event.target as HTMLIonInfiniteScrollElement).complete();
  }

  toggleTag(tag: string): void {
    this.selectedTags.update(tags =>
      tags.includes(tag) ? tags.filter(t => t !== tag) : [...tags, tag]
    );
    this.load(true);
  }

  onDateFromChange(event: Event): void {
    this.dateFrom.set((event as CustomEvent).detail.value ?? '');
    if (this.isInvalidDateRange()) return;
    this.load(true);
  }

  onDateToChange(event: Event): void {
    this.dateTo.set((event as CustomEvent).detail.value ?? '');
    if (this.isInvalidDateRange()) return;
    this.load(true);
  }

  private isInvalidDateRange(): boolean {
    const from = this.dateFrom();
    const to   = this.dateTo();
    if (from && to && from > to) {
      this.notification.warning('La fecha "hasta" no puede ser anterior a "desde".');
      return true;
    }
    return false;
  }

  clearFilters(): void {
    this.selectedTags.set([]);
    this.dateFrom.set('');
    this.dateTo.set('');
    this.load(true);
  }

  stressLabel(level: StressLevel): string {
    return STRESS_LABELS[level] ?? level;
  }

  private async load(reset: boolean): Promise<void> {
    if (reset) {
      this.page = 1;
      this.items.set([]);
      this.hasMore.set(true);
    }
    this.isLoading.set(true);
    try {
      const results = await this.historyService.getSummary({
        page:      this.page,
        limit:     LIMIT,
        tags:      this.selectedTags().length ? this.selectedTags() : undefined,
        date_from: this.dateFrom() || undefined,
        date_to:   this.dateTo()   || undefined,
      });
      this.items.update(prev => reset ? results : [...prev, ...results]);
      this.hasMore.set(results.length === LIMIT);
      this.page++;
    } catch {
      // Errors handled globally by interceptor
    } finally {
      this.isLoading.set(false);
    }
  }
}
