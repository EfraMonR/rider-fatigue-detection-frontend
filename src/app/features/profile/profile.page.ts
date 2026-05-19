import { Component, OnInit, ChangeDetectionStrategy, signal, inject } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { IonContent, IonItem, IonInput, IonButton, IonNote } from '@ionic/angular/standalone';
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
    ReactiveFormsModule,
    IonContent, IonItem, IonInput, IonButton, IonNote,
    AppHeaderComponent,
    CalibrationComponent,
    TagsManagerComponent,
    ContactsManagerComponent,
  ],
  template: `
    <app-header title="Perfil"></app-header>

    <ion-content class="ion-padding">

      @if (profile()) {
        <!-- Personal data -->
        <section class="profile-section">
          <p class="section-title">Datos personales</p>
          <ion-note color="medium" class="email-note">{{ profile()!.email }}</ion-note>

          <form [formGroup]="nameForm" (ngSubmit)="saveName()">
            <ion-item>
              <ion-input
                label="Nombre"
                labelPlacement="stacked"
                placeholder="Tu nombre"
                formControlName="name"
                aria-label="Nombre">
              </ion-input>
            </ion-item>
            <ion-button
              type="submit"
              expand="block"
              class="save-btn"
              [disabled]="nameForm.invalid || nameForm.pristine || isSavingName()">
              {{ isSavingName() ? 'Guardando...' : 'Guardar nombre' }}
            </ion-button>
          </form>
        </section>

        <div class="divider"></div>

        <!-- Calibration -->
        <section class="profile-section">
          <app-calibration
            [profile]="profile()"
            [isLoading]="isCalibrating()"
            (calibrate)="onCalibrate($event)">
          </app-calibration>
        </section>

        <div class="divider"></div>

        <!-- Tags -->
        <section class="profile-section">
          <app-tags-manager></app-tags-manager>
        </section>

        <div class="divider"></div>

        <!-- Contacts -->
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
    .section-title { font-weight: 600; font-size: 16px; margin: 0 0 8px; }
    .email-note { display: block; margin-bottom: 12px; }
    .save-btn { margin-top: 12px; }
    .divider { height: 1px; background: var(--ion-color-light-shade); margin: 4px 0; }
  `],
})
export class ProfilePage implements OnInit {
  private readonly profileService = inject(ProfileService);
  private readonly authService    = inject(AuthService);
  private readonly notification   = inject(NotificationService);
  private readonly fb             = inject(FormBuilder);

  readonly profile       = signal<UserProfile | null>(null);
  readonly isSavingName  = signal(false);
  readonly isCalibrating = signal(false);

  readonly nameForm = this.fb.group({
    name: ['', Validators.required],
  });

  async ngOnInit(): Promise<void> {
    try {
      const p = await this.profileService.getProfile();
      this.profile.set(p);
      if (p.name) {
        this.nameForm.patchValue({ name: p.name });
        this.nameForm.markAsPristine();
      }
    } catch {
      this.notification.error('No se pudo cargar el perfil.');
    }
  }

  async saveName(): Promise<void> {
    if (this.nameForm.invalid || this.nameForm.pristine) return;
    this.isSavingName.set(true);
    try {
      const updated = await this.profileService.updateName(this.nameForm.value.name!);
      this.profile.set(updated);
      this.nameForm.markAsPristine();
      this.notification.success('Nombre actualizado.');
    } catch (err: any) {
      this.notification.error(getErrorMessage(err?.code));
    } finally {
      this.isSavingName.set(false);
    }
  }

  async onCalibrate(bpm: number): Promise<void> {
    this.isCalibrating.set(true);
    try {
      const updated = await this.profileService.calibrate(bpm);
      this.profile.set(updated);
      // sync auth service signal so onboarding guard re-evaluates
      await this.authService.loadProfile();
      this.notification.success('Calibración guardada correctamente.');
    } catch (err: any) {
      this.notification.error(getErrorMessage(err?.code ?? 'INVALID_BPM_RANGE'));
    } finally {
      this.isCalibrating.set(false);
    }
  }
}
