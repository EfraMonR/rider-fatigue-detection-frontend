import { Component, ChangeDetectionStrategy, signal, computed, inject, OnInit } from '@angular/core';
import { ViewWillEnter } from '@ionic/angular';
import { firstValueFrom } from 'rxjs';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import {
  IonContent, IonRefresher, IonRefresherContent,
  IonButton, IonIcon,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { pulseOutline, informationCircleOutline } from 'ionicons/icons';
import { AppHeaderComponent } from '../../shared/components/app-header/app-header.component';
import { SkeletonLoaderComponent } from '../../shared/components/skeleton-loader/skeleton-loader.component';
import { ResultCardComponent } from '../analysis/result-card/result-card.component';
import { AuthService } from '../../core/auth/auth.service';
import { ApiService } from '../../core/http/api.service';
import { CacheService } from '../../core/cache/cache.service';
import { NotificationService } from '../../core/notifications/notification.service';
import { AnalysisResult } from '../analysis/analysis.types';
import { HistoryItem } from '../history/history.types';

const CACHE_KEY = 'history:latest';
const CACHE_TTL = 5 * 60 * 1000; // 5 min

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.page.html',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonContent, IonRefresher, IonRefresherContent, IonButton, IonIcon,
    RouterLink, DatePipe,
    AppHeaderComponent, SkeletonLoaderComponent, ResultCardComponent,
  ],
  styles: [`
    .calibration-banner {
      display: flex;
      align-items: center;
      gap: 8px;
      background: rgba(var(--ion-color-warning-rgb), 0.15);
      color: var(--ion-color-warning-shade);
      padding: 10px 16px;
      font-size: 13px;
      line-height: 1.4;
    }
    .calibration-banner ion-icon { font-size: 20px; flex-shrink: 0; }
    .section-header {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      margin-bottom: 8px;
    }
    .section-title {
      font-size: 16px;
      font-weight: 600;
      margin: 0;
      color: var(--ion-color-dark);
    }
    .section-date {
      font-size: 12px;
      color: var(--ion-color-medium);
    }
    .empty-state {
      text-align: center;
      padding: 48px 16px;
    }
    .empty-icon {
      font-size: 56px;
      color: var(--ion-color-light-shade);
      display: block;
      margin: 0 auto 16px;
    }
    .empty-state h3 { font-size: 18px; font-weight: 600; margin: 0 0 8px; }
    .empty-state p  { font-size: 14px; color: var(--ion-color-medium); margin: 0 0 20px; }
  `],
})
export class DashboardPage implements OnInit, ViewWillEnter {
  readonly auth = inject(AuthService);
  private readonly api          = inject(ApiService);
  private readonly cache        = inject(CacheService);
  private readonly notification = inject(NotificationService);

  readonly isLoading      = signal(true);
  readonly latestResult   = signal<AnalysisResult | null>(null);
  readonly latestDate     = signal<string | null>(null);

  readonly isFromToday = computed(() => {
    const d = this.latestDate();
    if (!d) return false;
    const date = new Date(d);
    const now  = new Date();
    return date.getFullYear() === now.getFullYear() &&
           date.getMonth()    === now.getMonth()    &&
           date.getDate()     === now.getDate();
  });

  constructor() {
    addIcons({ pulseOutline, informationCircleOutline });
  }

  async ngOnInit(): Promise<void> {
    await this.loadLatest();
  }

  async ionViewWillEnter(): Promise<void> {
    await this.cache.invalidate(CACHE_KEY);
    await this.loadLatest();
  }

  async onRefresh(event: Event): Promise<void> {
    await this.cache.invalidate(CACHE_KEY);
    await this.loadLatest();
    (event.target as HTMLIonRefresherElement).complete();
  }

  private async loadLatest(): Promise<void> {
    this.isLoading.set(true);
    try {
      const cached = await this.cache.get<HistoryItem[]>(CACHE_KEY);
      if (cached) {
        this.latestDate.set(cached[0]?.timestamp ?? null);
        this.latestResult.set(cached[0] ? { ...cached[0], session_id: cached[0].id } as unknown as AnalysisResult : null);
        return;
      }
      const res = await firstValueFrom(
        this.api.get<{ items: HistoryItem[] }>('/history/summary', { limit: 1 })
      );
      const list = res?.items ?? [];
      await this.cache.set(CACHE_KEY, list, CACHE_TTL);
      this.latestDate.set(list[0]?.timestamp ?? null);
      this.latestResult.set(list[0] ? { ...list[0], session_id: list[0].id } as unknown as AnalysisResult : null);
    } catch {
      this.notification.error('No se pudo cargar el último análisis.');
    } finally {
      this.isLoading.set(false);
    }
  }
}
