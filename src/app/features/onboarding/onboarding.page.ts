import { Component, ChangeDetectionStrategy, signal, inject } from '@angular/core';
import { Router } from '@angular/router';
import {
  IonHeader, IonToolbar, IonTitle, IonContent,
  IonSegment, IonSegmentButton, IonLabel,
  IonButton, IonSpinner, IonIcon, ModalController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { pulseOutline, checkmarkCircleOutline } from 'ionicons/icons';
import { DropzoneComponent } from '../upload/dropzone/dropzone.component';
import { ManualFormComponent, ManualFormValue } from '../upload/manual-form/manual-form.component';
import { ColumnSelectorComponent } from '../upload/column-selector/column-selector.component';
import { AnalysisService } from '../analysis/analysis.service';
import { GeolocationService } from '../../core/native/geolocation.service';
import { NotificationService } from '../../core/notifications/notification.service';
import { AuthService } from '../../core/auth/auth.service';
import { getErrorMessage } from '../../core/errors/error-dictionary';
import { AppError } from '../../core/errors/app-error';

@Component({
  selector: 'app-onboarding',
  templateUrl: './onboarding.page.html',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonHeader, IonToolbar, IonTitle, IonContent,
    IonSegment, IonSegmentButton, IonLabel,
    IonButton, IonSpinner, IonIcon,
    DropzoneComponent, ManualFormComponent,
  ],
  styles: [`
    .welcome-section {
      text-align: center;
      padding: 24px 0 20px;
    }
    .welcome-icon {
      font-size: 56px;
      color: var(--ion-color-primary);
      display: block;
      margin: 0 auto 12px;
    }
    .welcome-section h2 {
      font-size: 20px;
      font-weight: 700;
      margin: 0 0 8px;
    }
    .welcome-section p {
      font-size: 14px;
      color: var(--ion-color-medium);
      line-height: 1.5;
      margin: 0;
    }
    ion-segment { margin: 20px 0 12px; }
    .analyze-btn { margin-top: 12px; }
    .analyzing-overlay {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      padding: 24px 0;
      color: var(--ion-color-medium);
    }
  `],
})
export class OnboardingPage {
  private readonly analysisService = inject(AnalysisService);
  private readonly geolocation     = inject(GeolocationService);
  private readonly notification    = inject(NotificationService);
  private readonly auth            = inject(AuthService);
  private readonly modalCtrl       = inject(ModalController);
  private readonly router          = inject(Router);

  readonly activeSegment = signal<'file' | 'manual'>('file');
  readonly isLoading     = signal(false);
  readonly pendingFile   = signal<File | null>(null);

  constructor() {
    addIcons({ pulseOutline, checkmarkCircleOutline });
  }

  onSegmentChange(event: Event): void {
    this.activeSegment.set((event as CustomEvent).detail.value as 'file' | 'manual');
    this.pendingFile.set(null);
  }

  onFileSelected(file: File): void {
    this.pendingFile.set(file);
  }

  async submitFileAnalysis(): Promise<void> {
    const file = this.pendingFile();
    if (!file) return;
    await this.submitFile(file);
  }

  async onManualSubmit(data: ManualFormValue): Promise<void> {
    this.isLoading.set(true);
    const geo = await this.geolocation.getCurrentPosition();
    try {
      await this.analysisService.manualInput({
        series: data.series,
        lat: geo?.lat,
        lon: geo?.lon,
      });
      await this.handleSuccess();
    } catch (err) {
      this.handleError(err as AppError);
    } finally {
      this.isLoading.set(false);
    }
  }

  private async submitFile(file: File, bpmColumn?: string): Promise<void> {
    this.isLoading.set(true);
    const geo = await this.geolocation.getCurrentPosition();
    try {
      await this.analysisService.uploadFile(file, {
        lat: geo?.lat,
        lon: geo?.lon,
        bpm_column: bpmColumn,
      });
      await this.handleSuccess();
    } catch (err) {
      const appErr = err as AppError;
      if (appErr.code === 'COLUMN_SELECTION_REQUIRED') {
        const columns = (appErr.details?.['columns'] as string[]) ?? [];
        const selected = await this.openColumnSelector(columns);
        if (selected) await this.submitFile(file, selected);
      } else {
        this.handleError(appErr);
      }
    } finally {
      this.isLoading.set(false);
    }
  }

  private async handleSuccess(): Promise<void> {
    await this.auth.loadProfile();
    this.notification.success('¡Perfil basal actualizado! Ahora podés comenzar tus viajes.');
    await this.router.navigateByUrl('/tabs/dashboard', { replaceUrl: true });
  }

  private handleError(err: AppError): void {
    if (err.code === 'FILE_TOO_LARGE') {
      this.notification.warning('Archivo demasiado grande. Intentá con uno más pequeño.');
    } else {
      this.notification.error(getErrorMessage(err.code));
    }
  }

  private async openColumnSelector(columns: string[]): Promise<string | null> {
    const modal = await this.modalCtrl.create({
      component: ColumnSelectorComponent,
      componentProps: { columns },
      breakpoints: [0, 0.5, 0.75],
      initialBreakpoint: 0.5,
    });
    await modal.present();
    const { data, role } = await modal.onWillDismiss<string>();
    return role === 'selected' ? (data ?? null) : null;
  }
}
