import { Component, Input, ChangeDetectionStrategy, inject } from '@angular/core';
import {
  IonHeader, IonToolbar, IonTitle, IonButtons, IonButton,
  IonContent, IonList, IonItem, IonLabel, ModalController,
} from '@ionic/angular/standalone';

@Component({
  selector: 'app-column-selector',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonContent, IonList, IonItem, IonLabel],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>Seleccioná la columna BPM</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="dismiss()" aria-label="Cancelar">Cancelar</ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <p class="ion-padding" style="color: var(--ion-color-medium); font-size: 14px;">
        No pudimos identificar la columna de ritmo cardíaco. Seleccioná la correcta:
      </p>
      <ion-list>
        @for (col of columns; track col) {
          <ion-item button detail (click)="select(col)">
            <ion-label>{{ col }}</ion-label>
          </ion-item>
        }
      </ion-list>
    </ion-content>
  `,
})
export class ColumnSelectorComponent {
  @Input() columns: string[] = [];

  private readonly modalCtrl = inject(ModalController);

  select(column: string): void {
    this.modalCtrl.dismiss(column, 'selected');
  }

  dismiss(): void {
    this.modalCtrl.dismiss(null, 'cancel');
  }
}
