import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { NetworkStatusService } from '../../../core/offline/network-status.service';

@Component({
  selector: 'app-offline-banner',
  template: `
    @if (!network.isOnline()) {
      <div class="offline-banner" role="alert" aria-live="polite">
        Sin conexión — Modo offline activo
      </div>
    }
  `,
  styles: [`
    .offline-banner {
      background: var(--ion-color-warning);
      color: var(--ion-color-warning-contrast);
      text-align: center;
      padding: 6px 16px;
      font-size: 13px;
      font-weight: 500;
    }
  `],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OfflineBannerComponent {
  readonly network = inject(NetworkStatusService);
}
