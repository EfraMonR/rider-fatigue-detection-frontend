import { Component, ChangeDetectionStrategy } from '@angular/core';
import { IonHeader, IonToolbar, IonTitle, IonContent } from '@ionic/angular/standalone';

@Component({
  selector: 'app-profile',
  template: `
    <ion-header><ion-toolbar><ion-title>Perfil</ion-title></ion-toolbar></ion-header>
    <ion-content class="ion-padding"><p>Perfil — Fase 7</p></ion-content>
  `,
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonHeader, IonToolbar, IonTitle, IonContent],
})
export class ProfilePage {}
