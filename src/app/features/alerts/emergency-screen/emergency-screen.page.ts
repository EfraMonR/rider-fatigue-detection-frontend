import { Component, ChangeDetectionStrategy, signal, inject, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import {
  IonHeader, IonToolbar, IonTitle, IonContent,
  IonButton, IonIcon, IonSpinner,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { checkmarkCircleOutline, alertCircleOutline, refreshOutline, arrowBackOutline } from 'ionicons/icons';
import { AlertsService } from '../alerts.service';
import { HapticsService } from '../../../core/native/haptics.service';
import { ProfileService } from '../../profile/profile.service';
import { getErrorMessage } from '../../../core/errors/error-dictionary';
import { AppError } from '../../../core/errors/app-error';

@Component({
  selector: 'app-emergency-screen',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonHeader, IonToolbar, IonTitle, IonContent,
    IonButton, IonIcon, IonSpinner,
  ],
  template: `
    <ion-header>
      <ion-toolbar color="danger">
        <ion-title>Alerta de emergencia</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <div class="emergency-container">

        @if (isSending()) {
          <div class="status-block" role="status" aria-live="polite">
            <ion-spinner name="crescent" color="danger"></ion-spinner>
            <p>Enviando alerta a tus contactos...</p>
          </div>
        }

        @if (!isSending() && isSent()) {
          <div class="status-block success" role="status" aria-live="polite">
            <ion-icon name="checkmark-circle-outline" color="success"></ion-icon>
            <h2>Alerta enviada</h2>
            <p>Tus contactos de emergencia fueron notificados.</p>
          </div>
        }

        @if (!isSending() && errorMessage()) {
          <div class="status-block error" role="alert" aria-live="assertive">
            <ion-icon name="alert-circle-outline" color="danger"></ion-icon>
            <h2>No se pudo enviar</h2>
            <p>{{ errorMessage() }}</p>
            <ion-button fill="outline" color="danger" (click)="retrySend()">
              <ion-icon name="refresh-outline" slot="start"></ion-icon>
              Reintentar
            </ion-button>
          </div>
        }

        <ion-button
          expand="block"
          fill="outline"
          color="medium"
          class="back-btn"
          (click)="goBack()">
          <ion-icon name="arrow-back-outline" slot="start"></ion-icon>
          Volver al inicio
        </ion-button>

      </div>
    </ion-content>
  `,
  styles: [`
    .emergency-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 24px;
      padding-top: 40px;
    }
    .status-block {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      text-align: center;
      width: 100%;
    }
    .status-block ion-icon {
      font-size: 64px;
    }
    .status-block h2 {
      font-size: 22px;
      font-weight: 700;
      margin: 0;
    }
    .status-block p {
      font-size: 15px;
      color: var(--ion-color-medium);
      margin: 0;
      max-width: 280px;
    }
    .back-btn {
      margin-top: 16px;
      width: 100%;
    }
  `],
})
export class EmergencyScreenPage implements OnInit {
  private readonly alertsService  = inject(AlertsService);
  private readonly haptics        = inject(HapticsService);
  private readonly profileService = inject(ProfileService);
  private readonly router         = inject(Router);

  private readonly sessionId = (history.state as { session_id?: string }).session_id;

  readonly isSending     = signal(true);
  readonly isSent        = signal(false);
  readonly errorMessage  = signal<string | null>(null);

  constructor() {
    addIcons({ checkmarkCircleOutline, alertCircleOutline, refreshOutline, arrowBackOutline });
  }

  async ngOnInit(): Promise<void> {
    await this.haptics.alert();
    await this.sendAlert();
  }

  async retrySend(): Promise<void> {
    await this.sendAlert();
  }

  goBack(): void {
    this.router.navigateByUrl('/tabs/dashboard', { replaceUrl: true });
  }

  private async sendAlert(): Promise<void> {
    this.isSending.set(true);
    this.isSent.set(false);
    this.errorMessage.set(null);
    try {
      const contacts = await this.profileService.getContacts();
      const contactIds = contacts.map(c => c.id);
      await this.alertsService.sendAlert(this.sessionId, contactIds);
      this.isSent.set(true);
    } catch (err) {
      const code = (err as AppError).code;
      this.errorMessage.set(getErrorMessage(code));
    } finally {
      this.isSending.set(false);
    }
  }
}
