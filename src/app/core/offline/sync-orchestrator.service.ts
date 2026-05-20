import { Injectable, inject } from '@angular/core';
import { filter, switchMap, take } from 'rxjs';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../http/api.service';
import { NetworkStatusService } from './network-status.service';
import { NotificationService } from '../notifications/notification.service';
import { SyncQueueService } from './sync-queue.service';
import { SyncItem, ManualInputPayload, FileUploadPayload } from './offline.types';
import { AnalysisResult } from '../../features/analysis/analysis.types';
import { AppError } from '../errors/app-error';

const MAX_RETRIES = 5;

@Injectable({ providedIn: 'root' })
export class SyncOrchestratorService {
  private readonly network      = inject(NetworkStatusService);
  private readonly queue        = inject(SyncQueueService);
  private readonly api          = inject(ApiService);
  private readonly notification = inject(NotificationService);

  start(): void {
    this.network.isOnline$.pipe(
      filter(online => online),
      switchMap(() => this.drainQueue()),
    ).subscribe();
  }

  private async drainQueue(): Promise<void> {
    const pending = await this.queue.getPending();
    if (!pending.length) return;

    let synced = 0, failed = 0;

    for (const item of pending) {
      const success = await this.syncItem(item);
      if (success) synced++; else failed++;
    }

    if (synced > 0 || failed > 0) {
      const msg = failed > 0
        ? `${synced} registro(s) sincronizado(s), ${failed} con error.`
        : `${synced} registro(s) sincronizado(s).`;
      failed > 0
        ? this.notification.warning(msg)
        : this.notification.success(msg);
    }
  }

  private async syncItem(item: SyncItem): Promise<boolean> {
    try {
      if (item.type === 'manual_input') {
        await firstValueFrom(
          this.api.post<AnalysisResult>(item.endpoint, item.payload as ManualInputPayload),
        );
      } else {
        const p = item.payload as FileUploadPayload;
        const blob = await fetch(`data:application/octet-stream;base64,${p.file_base64}`).then(r => r.blob());
        const file = new File([blob], p.filename);
        const form = new FormData();
        form.append('file', file);
        if (p.lat  != null) form.append('lat',  String(p.lat));
        if (p.lon  != null) form.append('lon',  String(p.lon));
        if (p.tags?.length) form.append('tags', p.tags.join(','));
        await firstValueFrom(this.api.postForm<AnalysisResult>(item.endpoint, form));
      }
      await this.queue.remove(item.id);
      return true;
    } catch (err) {
      const code = (err as AppError).code;
      const isNetworkError = !code || code === 'NETWORK_ERROR';
      if (isNetworkError) return false; // keep pending, retry later

      await this.queue.incrementRetry(item.id);
      if (item.retry_count + 1 >= MAX_RETRIES) {
        await this.queue.markFailed(item.id, code ?? 'UNKNOWN');
      }
      return false;
    }
  }
}
