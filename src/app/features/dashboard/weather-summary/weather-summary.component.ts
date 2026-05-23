import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { cloudOutline } from 'ionicons/icons';
import { WeatherImpact } from '../../analysis/analysis.types';

@Component({
  selector: 'app-weather-summary',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonIcon],
  template: `
    @if (weatherImpact && (weatherImpact.severity === 'low' || weatherImpact.severity === 'moderate' || weatherImpact.severity === 'high')) {
      <div class="weather-row" [class]="'sev-' + weatherImpact.severity" role="note">
        <ion-icon name="cloud-outline"></ion-icon>
        <span>{{ weatherImpact.message }}</span>
      </div>
    }
  `,
  styles: [`
    .weather-row {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 10px 14px;
      border-radius: 10px;
      font-size: 14px;
      margin-top: 8px;
    }
    .sev-low      { background: rgba(255,196,9,0.12); color: var(--ion-color-warning-shade); }
    .sev-moderate { background: rgba(255,196,9,0.22); color: var(--ion-color-warning-shade); }
    .sev-high     { background: rgba(235,68,90,0.15); color: var(--ion-color-danger-shade);  }
  `],
})
export class WeatherSummaryComponent {
  @Input() weatherImpact: WeatherImpact | null = null;

  constructor() {
    addIcons({ cloudOutline });
  }
}
