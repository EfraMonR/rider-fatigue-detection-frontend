import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/http/api.service';
import { CacheService } from '../../core/cache/cache.service';
import { TrendsResponse, DistributionResponse, CorrelationsResponse, TrendPeriod } from './stats.types';


const TTL = 30 * 60 * 1000; // 30 min

@Injectable({ providedIn: 'root' })
export class StatsService {
  private readonly api   = inject(ApiService);
  private readonly cache = inject(CacheService);

  async getTrends(period: TrendPeriod): Promise<TrendsResponse> {
    const key = `stats:trends:${period}`;
    const cached = await this.cache.get<TrendsResponse>(key);
    if (cached) return cached;
    const data = await firstValueFrom(this.api.get<TrendsResponse>('/stats/trends', { period }));
    await this.cache.set(key, data, TTL);
    return data;
  }

  async getDistribution(): Promise<DistributionResponse> {
    const key = 'stats:distribution';
    const cached = await this.cache.get<DistributionResponse>(key);
    if (cached) return cached;
    const data = await firstValueFrom(this.api.get<DistributionResponse>('/stats/distribution'));
    await this.cache.set(key, data, TTL);
    return data;
  }

  async getCorrelations(): Promise<CorrelationsResponse> {
    const key = 'stats:correlations';
    const cached = await this.cache.get<CorrelationsResponse>(key);
    if (cached) return cached;
    const data = await firstValueFrom(this.api.get<CorrelationsResponse>('/stats/correlations'));
    await this.cache.set(key, data, TTL);
    return data;
  }

  async invalidateAll(): Promise<void> {
    await this.cache.invalidate('stats:');
  }
}
