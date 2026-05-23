import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/http/api.service';
import { CacheService } from '../../core/cache/cache.service';
import { HistoryItem, HistoryDetail, HistorySummaryParams } from './history.types';

const SUMMARY_TTL = 5 * 60 * 1000;

@Injectable({ providedIn: 'root' })
export class HistoryService {
  private readonly api   = inject(ApiService);
  private readonly cache = inject(CacheService);

  async getSummary(params: HistorySummaryParams): Promise<HistoryItem[]> {
    const isUnfiltered = !params.tags?.length && !params.date_from && !params.date_to;
    const cacheKey = isUnfiltered ? `history:summary:p${params.page}l${params.limit}` : null;

    if (cacheKey) {
      const cached = await this.cache.get<HistoryItem[]>(cacheKey);
      if (cached) return cached;
    }

    const query: Record<string, string | number | boolean> = {
      page:  params.page,
      limit: params.limit,
    };
    if (params.tags?.length)  query['tags']      = params.tags.join(',');
    if (params.date_from)     query['date_from'] = params.date_from;
    if (params.date_to)       query['date_to']   = params.date_to;

    const res = await firstValueFrom(
      this.api.get<{ items: HistoryItem[]; total: number; page: number; limit: number }>('/history/summary', query)
    );

    if (cacheKey) await this.cache.set(cacheKey, res.items, SUMMARY_TTL);
    return res.items;
  }

  async getDetail(id: string): Promise<HistoryDetail> {
    return firstValueFrom(this.api.get<HistoryDetail>(`/history/${id}`));
  }

  async delete(id: string): Promise<void> {
    await firstValueFrom(this.api.delete<void>(`/history/${id}`));
    await this.cache.invalidate('history:summary');
  }

  async invalidateSummary(): Promise<void> {
    await this.cache.invalidate('history:summary');
  }
}
