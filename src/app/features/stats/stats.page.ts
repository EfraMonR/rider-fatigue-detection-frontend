import { Component, ChangeDetectionStrategy, signal, computed, inject, OnInit } from '@angular/core';
import { ViewWillEnter } from '@ionic/angular';
import {
  IonContent, IonRefresher, IonRefresherContent,
  IonSegment, IonSegmentButton, IonLabel,
  IonButton, IonIcon, IonList, IonItem, IonBadge,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { trendingUpOutline, pieChartOutline, statsChartOutline } from 'ionicons/icons';
import { BaseChartDirective, provideCharts, withDefaultRegisterables } from 'ng2-charts';
import type { ChartData, ChartOptions } from 'chart.js';
import { AppHeaderComponent } from '../../shared/components/app-header/app-header.component';
import { SkeletonLoaderComponent } from '../../shared/components/skeleton-loader/skeleton-loader.component';
import { StatsService } from './stats.service';
import { TrendsResponse, DistributionResponse, CorrelationPoint, TrendPeriod } from './stats.types';

type StatsTab = 'trends' | 'distribution' | 'correlations';

@Component({
  selector: 'app-stats',
  templateUrl: './stats.page.html',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [provideCharts(withDefaultRegisterables())],
  imports: [
    IonContent, IonRefresher, IonRefresherContent,
    IonSegment, IonSegmentButton, IonLabel,
    IonButton, IonIcon, IonList, IonItem, IonBadge,
    BaseChartDirective,
    AppHeaderComponent, SkeletonLoaderComponent,
  ],
  styles: [`
    .summary-cards {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 10px;
      margin-bottom: 4px;
    }
    .summary-card {
      background: var(--ion-color-light);
      border-radius: 14px;
      padding: 14px 12px;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .summary-card.success { background: rgba(var(--ion-color-success-rgb), 0.12); }
    .summary-card.danger  { background: rgba(var(--ion-color-danger-rgb),  0.12); }
    .summary-card.up      { background: rgba(var(--ion-color-danger-rgb),  0.10); }
    .summary-card.down    { background: rgba(var(--ion-color-success-rgb), 0.10); }
    .card-label { font-size: 12px; color: var(--ion-color-medium); margin-bottom: 4px; }
    .card-value { font-size: 26px; font-weight: 700; color: var(--ion-color-dark); }
    .card-sub   { font-size: 12px; color: var(--ion-color-medium); margin-top: 2px; }
    .summary-card.success .card-value { color: var(--ion-color-success); }
    .summary-card.danger  .card-value { color: var(--ion-color-danger); }
    .summary-card.up      .card-value { color: var(--ion-color-danger); }
    .summary-card.down    .card-value { color: var(--ion-color-success); }
    ion-segment { margin: 12px 16px; }
    .period-toggle { display: flex; gap: 8px; margin-bottom: 16px; }
    .chart-container { position: relative; height: 260px; }
    .chart-container--doughnut { height: 240px; max-width: 240px; margin: 0 auto; }
    .dist-legend { display: flex; justify-content: center; gap: 20px; margin-top: 16px; }
    .legend-item { display: flex; align-items: center; gap: 6px; font-size: 14px; }
    .dot { width: 12px; height: 12px; border-radius: 50%; display: inline-block; }
    .dot.green  { background: #2dd36f; }
    .dot.yellow { background: #ffc409; }
    .dot.red    { background: #eb445a; }
    .empty-state { padding-top: 48px; }
    .empty-icon { font-size: 48px; color: var(--ion-color-light-shade); display: block; margin: 0 auto 12px; }
    .empty-state p { color: var(--ion-color-medium); font-size: 14px; }
  `],
})
export class StatsPage implements OnInit, ViewWillEnter {
  private readonly statsService = inject(StatsService);

  readonly activeTab     = signal<StatsTab>('trends');
  readonly trendPeriod   = signal<TrendPeriod>('week');
  readonly isLoading     = signal(true);
  readonly trendsData    = signal<TrendsResponse | null>(null);
  readonly distributionData = signal<DistributionResponse | null>(null);
  readonly correlations        = signal<CorrelationPoint[]>([]);
  readonly correlationsMessage = signal<string | null>(null);

  readonly totalSessions = computed(() => this.distributionData()?.total ?? 0);

  readonly fitPercent = computed(() => {
    const d = this.distributionData();
    if (!d || d.total === 0) return null;
    const fit = (d.distribution.find(i => i.traffic_light === 'Green')?.count  ?? 0)
              + (d.distribution.find(i => i.traffic_light === 'Yellow')?.count ?? 0);
    return Math.round((fit / d.total) * 100);
  });

  readonly unfitPercent = computed(() => {
    const d = this.distributionData();
    if (!d || d.total === 0) return null;
    const unfit = d.distribution.find(i => i.traffic_light === 'Red')?.count ?? 0;
    return Math.round((unfit / d.total) * 100);
  });

  readonly trendDirection = computed((): 'up' | 'down' | 'stable' | null => {
    const d = this.trendsData();
    if (!d || d.points.length < 2) return null;
    const first = d.points[0].avg_risk_score;
    const last  = d.points[d.points.length - 1].avg_risk_score;
    return last > first + 2 ? 'up' : last < first - 2 ? 'down' : 'stable';
  });

  readonly lineChartOptions: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      y: { min: 0, max: 100, title: { display: true, text: 'Riesgo (%)' } },
      x: { ticks: { maxTicksLimit: 7 } },
    },
    plugins: { legend: { display: false } },
  };

  readonly doughnutChartOptions: ChartOptions<'doughnut'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
  };

  readonly lineChartData = computed<ChartData<'line'>>(() => {
    const d = this.trendsData();
    if (!d) return { labels: [], datasets: [] };
    return {
      labels: d.points.map(p => p.date),
      datasets: [{
        data: d.points.map(p => Math.round(p.avg_risk_score)),
        borderColor: '#3880ff',
        backgroundColor: 'rgba(56,128,255,0.15)',
        fill: true,
        tension: 0.4,
        pointRadius: 3,
      }],
    };
  });

  readonly doughnutChartData = computed<ChartData<'doughnut'>>(() => {
    const d = this.distributionData();
    if (!d) return { labels: [], datasets: [] };
    const green  = d.distribution.find(i => i.traffic_light === 'Green')?.count  ?? 0;
    const yellow = d.distribution.find(i => i.traffic_light === 'Yellow')?.count ?? 0;
    const red    = d.distribution.find(i => i.traffic_light === 'Red')?.count    ?? 0;
    return {
      labels: ['Verde', 'Amarillo', 'Rojo'],
      datasets: [{
        data: [green, yellow, red],
        backgroundColor: ['#2dd36f', '#ffc409', '#eb445a'],
        borderWidth: 0,
      }],
    };
  });

  distributionCount(tl: 'Green' | 'Yellow' | 'Red'): number {
    return this.distributionData()?.distribution.find(i => i.traffic_light === tl)?.count ?? 0;
  }

  constructor() {
    addIcons({ trendingUpOutline, pieChartOutline, statsChartOutline });
  }

  async ngOnInit(): Promise<void> {
    await this.loadCurrentTab();
  }

  async ionViewWillEnter(): Promise<void> {
    await this.statsService.invalidateAll();
    this.isLoading.set(true);
    await Promise.all([
      this.loadTrends(),
      this.loadDistribution(),
      this.activeTab() === 'correlations' ? this.loadCorrelations() : Promise.resolve(),
    ]);
    this.isLoading.set(false);
  }

  async onRefresh(event: Event): Promise<void> {
    await this.statsService.invalidateAll();
    await this.loadCurrentTab();
    (event.target as HTMLIonRefresherElement).complete();
  }

  async onTabChange(event: Event): Promise<void> {
    this.activeTab.set((event as CustomEvent).detail.value as StatsTab);
    await this.loadCurrentTab();
  }

  async setTrendPeriod(period: TrendPeriod): Promise<void> {
    this.trendPeriod.set(period);
    await this.loadTrends();
  }

  severityLabel(s: string): string {
    const map: Record<string, string> = {
      none:     'Sin condición climática',
      info:     'Condición informativa',
      low:      'Impacto leve',
      moderate: 'Impacto moderado',
      high:     'Impacto alto',
    };
    return map[s] ?? s;
  }

  severityColor(s: string): string {
    const map: Record<string, string> = {
      none: 'medium', info: 'primary', low: 'success', moderate: 'warning', high: 'danger',
    };
    return map[s] ?? 'medium';
  }

  private async loadCurrentTab(): Promise<void> {
    const tab = this.activeTab();
    this.isLoading.set(true);
    try {
      if (tab === 'trends')        await this.loadTrends();
      if (tab === 'distribution')  await this.loadDistribution();
      if (tab === 'correlations')  await this.loadCorrelations();
    } finally {
      this.isLoading.set(false);
    }
  }

  private async loadTrends(): Promise<void> {
    try {
      const data = await this.statsService.getTrends(this.trendPeriod());
      this.trendsData.set(data);
    } catch {
      this.trendsData.set(null);
    }
  }

  private async loadDistribution(): Promise<void> {
    try {
      const data = await this.statsService.getDistribution();
      this.distributionData.set(data);
    } catch {
      this.distributionData.set(null);
    }
  }

  private async loadCorrelations(): Promise<void> {
    try {
      const data = await this.statsService.getCorrelations();
      this.correlations.set(data.points);
      this.correlationsMessage.set(data.points.length === 0 ? (data.message ?? null) : null);
    } catch {
      this.correlations.set([]);
      this.correlationsMessage.set(null);
    }
  }
}
