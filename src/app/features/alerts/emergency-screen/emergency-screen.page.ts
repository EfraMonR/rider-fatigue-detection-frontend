import { Component, ChangeDetectionStrategy } from '@angular/core';
import { IonHeader, IonToolbar, IonTitle, IonContent } from '@ionic/angular/standalone';

@Component({
  selector: 'app-emergency-screen',
  template: `
    <ion-header><ion-toolbar color="danger"><ion-title>Alerta de emergencia</ion-title></ion-toolbar></ion-header>
    <ion-content class="ion-padding"><p>Pantalla de emergencia — Fase 8</p></ion-content>
  `,
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonHeader, IonToolbar, IonTitle, IonContent],
})
export class EmergencyScreenPage {}
