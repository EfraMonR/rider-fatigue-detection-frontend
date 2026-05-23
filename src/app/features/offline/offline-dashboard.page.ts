import { Component, ChangeDetectionStrategy, signal, inject, OnInit } from '@angular/core';
import {
  IonHeader, IonToolbar, IonTitle, IonContent, IonButton, IonIcon,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { wifiOutline } from 'ionicons/icons';
import { ManualFormComponent, ManualFormValue } from '../upload/manual-form/manual-form.component';
import { ResultCardComponent } from '../analysis/result-card/result-card.component';
import { LocalInferenceService } from '../../core/offline/local-inference.service';
import { SyncQueueService } from '../../core/offline/sync-queue.service';
import { NotificationService } from '../../core/notifications/notification.service';
import { AnalysisResult } from '../analysis/analysis.types';

@Component({
  selector: 'app-offline-dashboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonHeader, IonToolbar, IonTitle, IonContent, IonButton, IonIcon,
    ManualFormComponent, ResultCardComponent,
  ],
  template: `
    <ion-header>
      <ion-toolbar color="warning">
        <ion-title>Modo Offline</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <div class="offline-notice" role="alert">
        <ion-icon name="wifi-outline"></ion-icon>
        <span>Sin conexión — los resultados se guardan y sincronizan al reconectar.</span>
      </div>

      @if (!result()) {
        <app-manual-form
          [isLoading]="isLoading()"
          (submitForm)="onSubmit($event)">
        </app-manual-form>
      }

      @if (result()) {
        <app-result-card [result]="result()!" [isOffline]="true"></app-result-card>
        <ion-button expand="block" fill="outline" (click)="reset()" style="margin-top:12px">
          Nuevo análisis
        </ion-button>
      }
    </ion-content>
  `,
  styles: [`
    .offline-notice {
      display: flex;
      align-items: center;
      gap: 8px;
      background: rgba(255,196,9,0.12);
      color: var(--ion-color-warning-shade);
      padding: 10px 12px;
      border-radius: 8px;
      font-size: 13px;
      margin-bottom: 16px;
    }
  `],
})
export class OfflineDashboardPage implements OnInit {
  private readonly inference    = inject(LocalInferenceService);
  private readonly syncQueue    = inject(SyncQueueService);
  private readonly notification = inject(NotificationService);

  readonly isLoading = signal(false);
  readonly result    = signal<AnalysisResult | null>(null);

  constructor() {
    addIcons({ wifiOutline });
  }

  async ngOnInit(): Promise<void> {
    await this.inference.loadModel();
    await this.syncQueue.init();
  }

  async onSubmit(data: ManualFormValue): Promise<void> {
    this.isLoading.set(true);
    try {
      const localResult = this.inference.predict(data.series);
      await this.syncQueue.enqueue('manual_input', '/analysis/manual-input', {
        series: data.series,
        tags: [],
      }, localResult);
      this.result.set(localResult);
      this.notification.info('Resultado local guardado. Se sincronizará al reconectar.');
    } catch {
      this.notification.error('No se pudo calcular el resultado offline.');
    } finally {
      this.isLoading.set(false);
    }
  }

  reset(): void {
    this.result.set(null);
  }
}
