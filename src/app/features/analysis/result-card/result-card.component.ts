import { Component, Input, ChangeDetectionStrategy, inject } from '@angular/core';
import { Router } from '@angular/router';
import { IonCard, IonCardContent, IonButton, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { warningOutline, mailOutline } from 'ionicons/icons';
import { AnalysisResult } from '../analysis.types';
import { TrafficLightComponent } from '../../dashboard/traffic-light/traffic-light.component';
import { WeatherSummaryComponent } from '../../dashboard/weather-summary/weather-summary.component';

const STRESS_LABELS: Record<string, string> = {
  Low:      'Estrés bajo',
  Moderate: 'Estrés moderado',
  High:     'Estrés alto',
};

@Component({
  selector: 'app-result-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonCard, IonCardContent, IonButton, IonIcon, TrafficLightComponent, WeatherSummaryComponent],
  template: `
    <ion-card class="result-card" [class]="'result-' + result.traffic_light.toLowerCase()">
      <ion-card-content>

        <div class="result-main">
          <app-traffic-light [color]="result.traffic_light" [isOffline]="isOffline"></app-traffic-light>
          <div class="result-info">
            <h2 class="verdict" [class.unfit]="result.verdict === 'Unfit'">
              {{ result.verdict === 'Fit' ? 'Apto para conducir' : 'No apto para conducir' }}
            </h2>
            <p class="stress">{{ stressLabel }}</p>
            <div class="confidence" [class.low]="result.confidence_score < 80">
              <span>{{ result.confidence_score }}% de confianza</span>
            </div>
          </div>
        </div>

        @if (result.traffic_light === 'Yellow') {
          <div class="low-confidence-notice" role="alert">
            <ion-icon name="warning-outline"></ion-icon>
            <span>Señales de fatiga moderada. Considera tomar un descanso antes de continuar.</span>
          </div>
        }
        @if (result.traffic_light !== 'Yellow' && result.confidence_score < 80) {
          <div class="low-confidence-notice" role="alert">
            <ion-icon name="warning-outline"></ion-icon>
            <span>Resultados preliminares. Vuelve a intentarlo en un momento.</span>
          </div>
        }

        <app-weather-summary [weatherImpact]="result.weather_impact"></app-weather-summary>

        @if (isOffline) {
          <div class="offline-notice" role="note">
            Resultado local — sin datos climáticos disponibles.
          </div>
        }

        @if (result.traffic_light === 'Red') {
          <div class="auto-alert-notice" role="alert">
            <ion-icon name="mail-outline"></ion-icon>
            <span>Se notificó automáticamente a tus contactos de emergencia.</span>
          </div>
        }

      </ion-card-content>
    </ion-card>
  `,
  styles: [`
    .result-card { border-radius: 16px; margin: 16px 0; border: 2px solid transparent; }
    .result-card.result-green  { border-color: var(--ion-color-success); background: rgba(var(--ion-color-success-rgb), 0.04); }
    .result-card.result-yellow { border-color: var(--ion-color-warning); background: rgba(var(--ion-color-warning-rgb), 0.06); }
    .result-card.result-red    { border-color: var(--ion-color-danger);  background: rgba(var(--ion-color-danger-rgb),  0.04); }
    .result-main { display: flex; align-items: center; gap: 16px; }
    .result-info { flex: 1; }
    .verdict { font-size: 18px; font-weight: 700; margin: 0 0 4px; }
    .verdict.unfit { color: var(--ion-color-danger); }
    .stress { font-size: 14px; color: var(--ion-color-medium); margin: 0 0 6px; }
    .confidence { font-size: 13px; font-weight: 600; }
    .confidence.low { color: var(--ion-color-warning-shade); }
    .low-confidence-notice {
      display: flex; align-items: center; gap: 6px;
      background: rgba(255,196,9,0.12); color: var(--ion-color-warning-shade);
      padding: 8px 12px; border-radius: 8px; font-size: 13px; margin-top: 12px;
    }
    .offline-notice {
      font-size: 13px; color: var(--ion-color-medium);
      border-top: 1px solid var(--ion-color-light); padding-top: 8px; margin-top: 8px;
    }
    .auto-alert-notice {
      display: flex; align-items: center; gap: 8px;
      background: rgba(var(--ion-color-danger-rgb), 0.08);
      color: var(--ion-color-danger-shade);
      padding: 10px 12px; border-radius: 8px;
      font-size: 13px; margin-top: 12px;
    }
    .auto-alert-notice ion-icon { font-size: 18px; flex-shrink: 0; }
  `],
})
export class ResultCardComponent {
  @Input({ required: true }) result!: AnalysisResult;
  @Input() isOffline = false;

  private readonly router = inject(Router);

  constructor() {
    addIcons({ warningOutline, mailOutline });
  }

  get stressLabel(): string {
    return STRESS_LABELS[this.result.stress_level] ?? this.result.stress_level;
  }

  goToAlerts(): void {
    this.router.navigateByUrl('/emergency', { state: { session_id: this.result.session_id } });
  }
}
