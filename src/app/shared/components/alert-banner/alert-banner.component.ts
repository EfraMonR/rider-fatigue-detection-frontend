import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { warningOutline, closeOutline } from 'ionicons/icons';
import { AlertsService } from '../../../features/alerts/alerts.service';

@Component({
  selector: 'app-alert-banner',
  template: `
    @if (alerts.alertActive()) {
      <div class="alert-banner" role="alert" aria-live="assertive">
        <ion-icon name="warning-outline"></ion-icon>
        <span>Alerta enviada a tus contactos de emergencia</span>
        <button class="close-btn" (click)="alerts.clearAlert()" aria-label="Cerrar">
          <ion-icon name="close-outline"></ion-icon>
        </button>
      </div>
    }
  `,
  styles: [`
    .alert-banner {
      display: flex;
      align-items: center;
      gap: 8px;
      background: var(--ion-color-danger);
      color: var(--ion-color-danger-contrast);
      padding: 8px 16px;
      font-size: 13px;
      font-weight: 500;
    }
    .alert-banner span { flex: 1; }
    .close-btn {
      background: none;
      border: none;
      color: inherit;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      min-width: 44px;
      min-height: 44px;
      padding: 0 8px;
    }
  `],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonIcon],
})
export class AlertBannerComponent {
  readonly alerts = inject(AlertsService);

  constructor() {
    addIcons({ warningOutline, closeOutline });
  }
}
