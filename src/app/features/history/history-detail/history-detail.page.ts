import { Component, ChangeDetectionStrategy } from '@angular/core';
import { IonHeader, IonToolbar, IonTitle, IonContent } from '@ionic/angular/standalone';

@Component({
  selector: 'app-history-detail',
  template: `
    <ion-header><ion-toolbar><ion-title>Detalle</ion-title></ion-toolbar></ion-header>
    <ion-content class="ion-padding"><p>Detalle de sesión — Fase 6</p></ion-content>
  `,
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonHeader, IonToolbar, IonTitle, IonContent],
})
export class HistoryDetailPage {}
