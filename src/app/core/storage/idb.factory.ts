import { Injectable } from '@angular/core';
import { openDB, IDBPDatabase, DBSchema } from 'idb';

interface SyncItem {
  id: string;
  type: 'manual_input' | 'file_upload';
  endpoint: string;
  payload: object;
  status: 'pending' | 'failed';
  error_code?: string;
  created_at: string;
  retry_count: number;
  local_result?: object;
}

interface CacheEntry {
  key: string;
  value: unknown;
  stored_at: string;
  ttl_ms: number;
}

interface AlertRideDB extends DBSchema {
  sync_queue: {
    key: string;
    value: SyncItem;
    indexes: { 'by-status': string; 'by-created': string };
  };
  cache_v1: {
    key: string;
    value: CacheEntry;
    indexes: { 'by-stored': string };
  };
}

@Injectable({ providedIn: 'root' })
export class IdbFactory {
  private db: IDBPDatabase<AlertRideDB> | null = null;

  async getDb(): Promise<IDBPDatabase<AlertRideDB>> {
    if (!this.db) {
      this.db = await openDB<AlertRideDB>('alertride-v1', 1, {
        upgrade(db) {
          const syncQueue = db.createObjectStore('sync_queue', { keyPath: 'id' });
          syncQueue.createIndex('by-status', 'status');
          syncQueue.createIndex('by-created', 'created_at');

          const cache = db.createObjectStore('cache_v1', { keyPath: 'key' });
          cache.createIndex('by-stored', 'stored_at');
        },
      });
    }
    return this.db;
  }
}
