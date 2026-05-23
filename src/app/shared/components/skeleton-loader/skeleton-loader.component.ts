import { Component, ChangeDetectionStrategy, Input } from '@angular/core';
import { IonSkeletonText, IonItem, IonLabel } from '@ionic/angular/standalone';

@Component({
  selector: 'app-skeleton-loader',
  template: `
    @for (_ of rows; track $index) {
      <ion-item lines="none">
        <ion-label>
          <ion-skeleton-text [animated]="true" [style.width]="width" [style.height]="height" />
        </ion-label>
      </ion-item>
    }
  `,
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonSkeletonText, IonItem, IonLabel],
})
export class SkeletonLoaderComponent {
  @Input() lines  = 3;
  @Input() width  = '100%';
  @Input() height = '20px';

  get rows(): unknown[] {
    return Array.from({ length: this.lines });
  }
}
