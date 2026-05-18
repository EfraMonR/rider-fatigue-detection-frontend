import { Component, ChangeDetectionStrategy } from '@angular/core';
import { IonHeader, IonToolbar, IonTitle, IonContent } from '@ionic/angular/standalone';

@Component({
  selector: 'app-onboarding',
  template: `
    <ion-header><ion-toolbar><ion-title>Bienvenida</ion-title></ion-toolbar></ion-header>
    <ion-content class="ion-padding"><p>Onboarding — Fase 5</p></ion-content>
  `,
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonHeader, IonToolbar, IonTitle, IonContent],
})
export class OnboardingPage {}
