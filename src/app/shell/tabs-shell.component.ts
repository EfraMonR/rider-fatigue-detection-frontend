import { Component, ChangeDetectionStrategy } from '@angular/core';
import {
  IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  homeOutline, pulseOutline, timeOutline, statsChartOutline, personOutline,
} from 'ionicons/icons';
import { OfflineBannerComponent } from '../shared/components/offline-banner/offline-banner.component';
import { AlertBannerComponent } from '../shared/components/alert-banner/alert-banner.component';

@Component({
  selector: 'app-tabs-shell',
  templateUrl: 'tabs-shell.component.html',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel,
    OfflineBannerComponent, AlertBannerComponent,
  ],
})
export class TabsShellComponent {
  constructor() {
    addIcons({ homeOutline, pulseOutline, timeOutline, statsChartOutline, personOutline });
  }
}
