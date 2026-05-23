import { Component, ChangeDetectionStrategy } from '@angular/core';
import {
  IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  homeOutline, pulseOutline, timeOutline, statsChartOutline, personOutline,
} from 'ionicons/icons';
import { inject } from '@angular/core';
import { OfflineBannerComponent } from '../shared/components/offline-banner/offline-banner.component';
import { AlertBannerComponent } from '../shared/components/alert-banner/alert-banner.component';
import { PendingBadgeComponent } from '../shared/components/pending-badge/pending-badge.component';
import { SyncQueueService } from '../core/offline/sync-queue.service';

@Component({
  selector: 'app-tabs-shell',
  templateUrl: 'tabs-shell.component.html',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel,
    OfflineBannerComponent, AlertBannerComponent, PendingBadgeComponent,
  ],
})
export class TabsShellComponent {
  readonly syncQueue = inject(SyncQueueService);

  constructor() {
    addIcons({ homeOutline, pulseOutline, timeOutline, statsChartOutline, personOutline });
  }
}
