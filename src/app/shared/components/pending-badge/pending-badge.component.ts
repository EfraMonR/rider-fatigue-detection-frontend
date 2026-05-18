import { Component, ChangeDetectionStrategy, Input } from '@angular/core';
import { IonBadge } from '@ionic/angular/standalone';

@Component({
  selector: 'app-pending-badge',
  template: `
    @if (count > 0) {
      <ion-badge color="danger" aria-label="{{ count }} registros pendientes">{{ count }}</ion-badge>
    }
  `,
  styles: [`
    ion-badge {
      position: absolute;
      top: 4px;
      right: 4px;
      font-size: 10px;
      min-width: 16px;
      height: 16px;
      border-radius: 8px;
      padding: 0 4px;
    }
  `],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonBadge],
})
export class PendingBadgeComponent {
  @Input() count = 0;
}
