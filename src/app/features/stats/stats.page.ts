import { Component, ChangeDetectionStrategy, signal, computed, inject, OnInit } from '@angular/core';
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
import { TrendsResponse, DistributionResponse, CorrelationItem, TrendPeriod } from './stats.types';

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
export class StatsPage implements OnInit {
  private readonly statsService = inject(StatsService);

  readonly activeTab     = signal<StatsTab>('trends');
  readonly trendPeriod   = signal<TrendPeriod>('week');
  readonly isLoading     = signal(true);
  readonly trendsData    = signal<TrendsResponse | null>(null);
  readonly distributionData = signal<DistributionResponse | null>(null);
  readonly correlations        = signal<CorrelationItem[]>([]);
  readonly correlationsMessage = signal<string | null>(null);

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

  impactColor(impact: CorrelationItem['impact']): string {
    return { low: 'success', moderate: 'warning', high: 'danger' }[impact];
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
