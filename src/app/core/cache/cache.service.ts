import { Injectable, inject } from '@angular/core';
import { IdbFactory } from '../storage/idb.factory';

interface CacheEntry<T = unknown> {
  key: string;
  value: T;
  stored_at: string;
  ttl_ms: number;
}

@Injectable({ providedIn: 'root' })
export class CacheService {
  private readonly idb = inject(IdbFactory);

  async get<T>(key: string): Promise<T | null> {
    const db = await this.idb.getDb();
    const entry = await db.get('cache_v1', key) as CacheEntry<T> | undefined;
    if (!entry) return null;

    if (entry.ttl_ms > 0) {
      const age = Date.now() - new Date(entry.stored_at).getTime();
      if (age > entry.ttl_ms) {
        await db.delete('cache_v1', key);
        return null;
      }
    }

    return entry.value;
  }

  async set<T>(key: string, value: T, ttlMs = 0): Promise<void> {
    const db = await this.idb.getDb();
    await db.put('cache_v1', {
      key,
      value,
      stored_at: new Date().toISOString(),
      ttl_ms: ttlMs,
    });
  }

  async invalidate(prefix?: string): Promise<void> {
    const db = await this.idb.getDb();
    const keys = await db.getAllKeys('cache_v1');
    const toDelete = prefix ? keys.filter(k => (k as string).startsWith(prefix)) : keys;
    await Promise.all(toDelete.map(k => db.delete('cache_v1', k)));
  }
}
