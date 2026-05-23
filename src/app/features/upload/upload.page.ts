import { Component, ChangeDetectionStrategy, signal, inject, OnInit, ViewChild } from '@angular/core';
import { ViewWillEnter } from '@ionic/angular';
import {
  IonContent, IonSegment, IonSegmentButton, IonLabel,
  IonButton, IonSpinner, IonIcon, IonChip, ModalController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { pulseOutline, locationOutline, locationSharp } from 'ionicons/icons';
import { AppHeaderComponent } from '../../shared/components/app-header/app-header.component';
import { DropzoneComponent } from './dropzone/dropzone.component';
import { ManualFormComponent, ManualFormValue } from './manual-form/manual-form.component';
import { ColumnSelectorComponent } from './column-selector/column-selector.component';
import { ResultCardComponent } from '../analysis/result-card/result-card.component';
import { TagSelectorComponent } from '../tags/tag-selector/tag-selector.component';
import { AnalysisService } from '../analysis/analysis.service';
import { AnalysisResult } from '../analysis/analysis.types';
import { ProfileService } from '../profile/profile.service';
import { UserTag } from '../profile/profile.types';
import { GeolocationService } from '../../core/native/geolocation.service';
import { NotificationService } from '../../core/notifications/notification.service';
import { NetworkStatusService } from '../../core/offline/network-status.service';
import { LocalInferenceService } from '../../core/offline/local-inference.service';
import { SyncQueueService } from '../../core/offline/sync-queue.service';
import { getErrorMessage } from '../../core/errors/error-dictionary';
import { AppError } from '../../core/errors/app-error';
import { StatsService } from '../stats/stats.service';
import { HistoryService } from '../history/history.service';

const OFFLINE_FILE_LIMIT_MB = 1;

@Component({
  selector: 'app-upload',
  templateUrl: './upload.page.html',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonContent, IonSegment, IonSegmentButton, IonLabel,
    IonButton, IonSpinner, IonIcon, IonChip,
    AppHeaderComponent, DropzoneComponent, ManualFormComponent, ResultCardComponent,
    TagSelectorComponent,
  ],
  styles: [`
    ion-segment { margin: 16px 0; }
    .segment-content { padding-top: 8px; }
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
export class UploadPage implements OnInit, ViewWillEnter {
  private readonly analysisService = inject(AnalysisService);
  private readonly profileService  = inject(ProfileService);
  private readonly geolocation     = inject(GeolocationService);
  private readonly notification    = inject(NotificationService);
  private readonly network         = inject(NetworkStatusService);
  private readonly localInference  = inject(LocalInferenceService);
  private readonly syncQueue       = inject(SyncQueueService);
  private readonly statsService    = inject(StatsService);
  private readonly historyService  = inject(HistoryService);
  private readonly modalCtrl       = inject(ModalController);

  readonly activeSegment  = signal<'file' | 'manual'>('file');
  readonly isLoading      = signal(false);
  readonly result         = signal<AnalysisResult | null>(null);
  readonly pendingFile    = signal<File | null>(null);
  readonly selectedTagIds = signal<string[]>([]);
  readonly geoStatus      = signal<'ok' | 'unavailable' | null>(null);
  @ViewChild(TagSelectorComponent) private tagSelector?: TagSelectorComponent;
  @ViewChild(DropzoneComponent)    private dropzone?: DropzoneComponent;
  private userTags: UserTag[] = [];

  constructor() {
    addIcons({ pulseOutline, locationOutline, locationSharp });
  }

  async ngOnInit(): Promise<void> {
    try {
      this.userTags = await this.profileService.getTags();
    } catch {
      // tags are optional, ignore fetch errors
    }
  }

  async ionViewWillEnter(): Promise<void> {
    this.result.set(null);
    this.pendingFile.set(null);
    this.activeSegment.set('file');
    this.selectedTagIds.set([]);
    this.geoStatus.set(null);
    this.dropzone?.reset();
    await this.tagSelector?.reload();
    const pos = await this.geolocation.getCurrentPosition();
    this.geoStatus.set(pos ? 'ok' : 'unavailable');
  }

  onSegmentChange(event: Event): void {
    const value = (event as CustomEvent).detail.value as 'file' | 'manual';
    this.activeSegment.set(value);
    this.result.set(null);
    this.pendingFile.set(null);
  }

  private selectedTagNames(): string[] {
    const ids = this.selectedTagIds();
    const tags = this.tagSelector?.tags() ?? this.userTags;
    return tags.filter(t => ids.includes(t.id)).map(t => t.name);
  }

  onFileSelected(file: File): void {
    this.pendingFile.set(file);
    this.result.set(null);
  }

  async submitFileAnalysis(): Promise<void> {
    const file = this.pendingFile();
    if (!file) return;
    await this.submitFile(file);
  }

  async onManualSubmit(data: ManualFormValue): Promise<void> {
    if (!this.network.isOnline()) {
      await this.submitManualOffline(data);
      return;
    }
    this.isLoading.set(true);
    this.result.set(null);
    const geo = await this.geolocation.getCurrentPosition();
    try {
      const result = await this.analysisService.manualInput({
        series: data.series,
        lat: geo?.lat,
        lon: geo?.lon,
        tags: this.selectedTagNames(),
      });
      this.handleSuccess(result);
    } catch (err) {
      this.handleError(err as AppError);
    } finally {
      this.isLoading.set(false);
    }
  }

  private async submitManualOffline(data: ManualFormValue): Promise<void> {
    this.isLoading.set(true);
    this.result.set(null);
    try {
      await this.localInference.loadModel();
      const geo = await this.geolocation.getCurrentPosition();
      const localResult = this.localInference.predict(data.series);
      await this.syncQueue.enqueue('manual_input', '/analysis/manual-input', {
        series: data.series, lat: geo?.lat, lon: geo?.lon, tags: this.selectedTagNames(),
      }, localResult);
      this.result.set(localResult);
      this.notification.info('Resultado local guardado. Se sincronizará al reconectar.');
    } catch {
      this.notification.error(getErrorMessage('NETWORK_ERROR'));
    } finally {
      this.isLoading.set(false);
    }
  }

  private async submitFile(file: File, bpmColumn?: string): Promise<void> {
    if (!this.network.isOnline()) {
      await this.submitFileOffline(file);
      return;
    }
    this.isLoading.set(true);
    this.result.set(null);
    const geo = await this.geolocation.getCurrentPosition();
    try {
      const result = await this.analysisService.uploadFile(file, {
        lat: geo?.lat,
        lon: geo?.lon,
        bpm_column: bpmColumn,
        tags: this.selectedTagNames(),
      });
      this.handleSuccess(result);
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

  private async submitFileOffline(file: File): Promise<void> {
    if (file.size > OFFLINE_FILE_LIMIT_MB * 1024 * 1024) {
      this.notification.warning(`Sin conexión: archivos mayores a ${OFFLINE_FILE_LIMIT_MB}MB no pueden encolarse offline.`);
      return;
    }
    this.isLoading.set(true);
    this.result.set(null);
    try {
      await this.localInference.loadModel();
      const geo = await this.geolocation.getCurrentPosition();
      // Serialize file to base64 for the queue
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve((reader.result as string).split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      // We can't infer series from a file offline — show a message
      this.notification.info('Sin conexión: el archivo se encoló y se analizará al reconectar.');
      await this.syncQueue.enqueue('file_upload', '/analysis/upload-file', {
        filename: file.name, file_base64: base64,
        lat: geo?.lat, lon: geo?.lon, tags: this.selectedTagNames(),
      });
    } catch {
      this.notification.error(getErrorMessage('NETWORK_ERROR'));
    } finally {
      this.isLoading.set(false);
    }
  }

  private handleSuccess(result: AnalysisResult): void {
    this.result.set(result);
    this.statsService.invalidateAll();
    this.historyService.invalidateSummary();
    if (result.traffic_light === 'Yellow') {
      this.notification.warning('Señales de fatiga moderada. Considera tomar un descanso.');
    } else if (result.confidence_score < 80) {
      this.notification.warning('Resultados preliminares. Vuelve a intentarlo en un momento.');
    }
  }

  private handleError(err: AppError): void {
    switch (err.code) {
      case 'FILE_TOO_LARGE':
        this.notification.warning(
          'Archivo demasiado grande. El procesamiento local estará disponible próximamente.',
        );
        break;
      case 'MODEL_NOT_AVAILABLE':
        this.notification.error(getErrorMessage('MODEL_NOT_AVAILABLE'));
        break;
      case 'NO_VALID_ROWS':
      case 'INVALID_BPM_RANGE':
      case 'INVALID_FILE_FORMAT':
      case 'UNSUPPORTED_MEDIA_TYPE':
        this.notification.error(getErrorMessage(err.code));
        break;
      default:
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
