import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/http/api.service';
import { AlertSendResponse } from './alerts.types';

@Injectable({ providedIn: 'root' })
export class AlertsService {
  private readonly api = inject(ApiService);

  readonly alertActive = signal(false);

  async sendAlert(sessionId: string | undefined, contactIds: string[]): Promise<AlertSendResponse> {
    const res = await firstValueFrom(
      this.api.post<AlertSendResponse>('/alerts/send', {
        session_id:  sessionId,
        contact_ids: contactIds,
      })
    );
    this.alertActive.set(true);
    return res;
  }

  clearAlert(): void {
    this.alertActive.set(false);
  }
}
