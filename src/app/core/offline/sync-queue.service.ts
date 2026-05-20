import { Injectable, inject, signal } from '@angular/core';
import { IdbFactory } from '../storage/idb.factory';
import { AnalysisResult } from '../../features/analysis/analysis.types';
import { FileUploadPayload, ManualInputPayload, SyncItem } from './offline.types';

@Injectable({ providedIn: 'root' })
export class SyncQueueService {
  private readonly idb = inject(IdbFactory);

  readonly countPending = signal(0);

  async init(): Promise<void> {
    const count = (await this.getPending()).length;
    this.countPending.set(count);
  }

  async enqueue(
    type: SyncItem['type'],
    endpoint: SyncItem['endpoint'],
    payload: ManualInputPayload | FileUploadPayload,
    localResult?: AnalysisResult,
  ): Promise<void> {
    const db = await this.idb.getDb();
    const item: SyncItem = {
      id: crypto.randomUUID(),
      type,
      endpoint,
      payload,
      status: 'pending',
      created_at: new Date().toISOString(),
      retry_count: 0,
      local_result: localResult,
    };
    await db.add('sync_queue', item);
    this.countPending.update(n => n + 1);
  }

  async getPending(): Promise<SyncItem[]> {
    const db = await this.idb.getDb();
    const all = await db.getAllFromIndex('sync_queue', 'by-status', 'pending');
    return (all as unknown as SyncItem[]).sort((a, b) => a.created_at.localeCompare(b.created_at));
  }

  async getFailed(): Promise<SyncItem[]> {
    const db = await this.idb.getDb();
    return db.getAllFromIndex('sync_queue', 'by-status', 'failed') as unknown as Promise<SyncItem[]>;
  }

  async markFailed(id: string, code: string): Promise<void> {
    const db = await this.idb.getDb();
    const item = await db.get('sync_queue', id);
    if (!item) return;
    item.status = 'failed';
    item.error_code = code;
    await db.put('sync_queue', item);
    this.countPending.update(n => Math.max(0, n - 1));
  }

  async incrementRetry(id: string): Promise<void> {
    const db = await this.idb.getDb();
    const item = await db.get('sync_queue', id);
    if (!item) return;
    item.retry_count += 1;
    await db.put('sync_queue', item);
  }

  async remove(id: string): Promise<void> {
    const db = await this.idb.getDb();
    const item = await db.get('sync_queue', id);
    if (!item) return;
    await db.delete('sync_queue', id);
    if (item.status === 'pending') {
      this.countPending.update(n => Math.max(0, n - 1));
    }
  }
}
