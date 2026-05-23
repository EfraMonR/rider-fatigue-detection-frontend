import { Component, OnInit, ChangeDetectionStrategy, signal, inject } from '@angular/core';
import { IonContent, IonNote } from '@ionic/angular/standalone';
import { AppHeaderComponent } from '../../shared/components/app-header/app-header.component';
import { CalibrationComponent } from './calibration/calibration.component';
import { TagsManagerComponent } from './tags-manager/tags-manager.component';
import { ContactsManagerComponent } from './contacts-manager/contacts-manager.component';
import { ProfileService } from './profile.service';
import { AuthService } from '../../core/auth/auth.service';
import { NotificationService } from '../../core/notifications/notification.service';
import { getErrorMessage } from '../../core/errors/error-dictionary';
import { UserProfile } from '../../core/auth/auth.types';

@Component({
  selector: 'app-profile',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonContent, IonNote,
    AppHeaderComponent,
    CalibrationComponent,
    TagsManagerComponent,
    ContactsManagerComponent,
  ],
  template: `
    <app-header title="Perfil"></app-header>

    <ion-content class="ion-padding">

      @if (profile()) {

        <section class="profile-section">
          <p class="section-title">Cuenta</p>
          <ion-note color="medium">{{ profile()!.email }}</ion-note>
        </section>

        <div class="divider"></div>

        <section class="profile-section">
          <app-calibration
            [profile]="profile()"
            [isLoading]="isCalibrating()"
            (calibrate)="onCalibrate($event)">
          </app-calibration>
        </section>

        <div class="divider"></div>

        <section class="profile-section">
          <app-tags-manager></app-tags-manager>
        </section>

        <div class="divider"></div>

        <section class="profile-section">
          <app-contacts-manager></app-contacts-manager>
        </section>

      } @else {
        <ion-note color="medium">Cargando perfil...</ion-note>
      }

    </ion-content>
  `,
  styles: [`
    .profile-section { padding: 12px 0; }
    .section-title { font-weight: 600; font-size: 16px; margin: 0 0 6px; }
    .divider { height: 1px; background: var(--ion-color-light-shade); margin: 4px 0; }
  `],
})
export class ProfilePage implements OnInit {
  private readonly profileService = inject(ProfileService);
  private readonly authService    = inject(AuthService);
  private readonly notification   = inject(NotificationService);

  readonly profile       = signal<UserProfile | null>(null);
  readonly isCalibrating = signal(false);

  async ngOnInit(): Promise<void> {
    try {
      this.profile.set(await this.profileService.getProfile());
    } catch {
      this.notification.error('No se pudo cargar el perfil.');
    }
  }

  async onCalibrate(bpm: number): Promise<void> {
    this.isCalibrating.set(true);
    try {
      const updated = await this.profileService.calibrate(bpm);
      this.profile.set(updated);
      await this.authService.loadProfile();
      this.notification.success('Calibración guardada correctamente.');
    } catch (err: any) {
      this.notification.error(getErrorMessage(err?.code ?? 'INVALID_BPM_RANGE'));
    } finally {
      this.isCalibrating.set(false);
    }
  }
}
