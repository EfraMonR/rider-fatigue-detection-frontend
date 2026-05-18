import { Component, ChangeDetectionStrategy } from '@angular/core';
import { IonHeader, IonToolbar, IonTitle, IonContent } from '@ionic/angular/standalone';

@Component({
  selector: 'app-offline-dashboard',
  template: `
    <ion-header><ion-toolbar><ion-title>Modo Offline</ion-title></ion-toolbar></ion-header>
    <ion-content class="ion-padding"><p>Modo offline — Fase 9</p></ion-content>
  `,
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonHeader, IonToolbar, IonTitle, IonContent],
})
export class OfflineDashboardPage {}
