import { Component, ChangeDetectionStrategy, Input, inject } from '@angular/core';
import { Router } from '@angular/router';
import {
  IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { moonOutline, sunnyOutline, logOutOutline } from 'ionicons/icons';
import { ThemeService } from '../../../core/theme/theme.service';
import { AuthService } from '../../../core/auth/auth.service';

@Component({
  selector: 'app-header',
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>{{ title }}</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="toggleTheme()" [attr.aria-label]="theme.isDark() ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'">
            <ion-icon [name]="theme.isDark() ? 'sunny-outline' : 'moon-outline'" slot="icon-only" />
          </ion-button>
          @if (showLogout) {
            <ion-button (click)="logout()" aria-label="Cerrar sesión" color="danger">
              <ion-icon name="log-out-outline" slot="icon-only" />
            </ion-button>
          }
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
  `,
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon],
})
export class AppHeaderComponent {
  @Input() title = 'Alert Ride';
  @Input() showLogout = false;

  readonly theme = inject(ThemeService);
  private readonly auth   = inject(AuthService);
  private readonly router = inject(Router);

  constructor() {
    addIcons({ moonOutline, sunnyOutline, logOutOutline });
  }

  async toggleTheme(): Promise<void> {
    await this.theme.toggle();
  }

  async logout(): Promise<void> {
    await this.auth.logout();
    await this.router.navigateByUrl('/login', { replaceUrl: true });
  }
}
