import { Component, ChangeDetectionStrategy, signal, inject, OnInit } from '@angular/core';
import { Location } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { DatePipe, DecimalPipe } from '@angular/common';
import {
  IonHeader, IonToolbar, IonTitle, IonContent,
  IonButtons, IonBackButton, IonButton, IonIcon,
  IonList, IonItem, IonLabel,
  ActionSheetController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { trashOutline, eyeOutline, eyeOffOutline } from 'ionicons/icons';
import { AppError } from '../../../core/errors/app-error';
import { NotificationService } from '../../../core/notifications/notification.service';
import { SkeletonLoaderComponent } from '../../../shared/components/skeleton-loader/skeleton-loader.component';
import { ResultCardComponent } from '../../analysis/result-card/result-card.component';
import { HistoryService } from '../history.service';
import { HistoryDetail } from '../history.types';

@Component({
  selector: 'app-history-detail',
  templateUrl: './history-detail.page.html',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe, DecimalPipe,
    IonHeader, IonToolbar, IonTitle, IonContent,
    IonButtons, IonBackButton, IonButton, IonIcon,
    IonList, IonItem, IonLabel,
    SkeletonLoaderComponent, ResultCardComponent,
  ],
  styles: [`
    .meta-list { margin-top: 16px; }
    .meta-list ion-item p  { font-size: 12px; color: var(--ion-color-medium); margin: 0; }
    .meta-list ion-item h3 { font-size: 15px; font-weight: 600; margin: 2px 0 0; }
    .raw-section { margin-top: 16px; }
    .raw-list { margin-top: 8px; }
    .raw-list ion-item p  { font-size: 11px; color: var(--ion-color-medium); }
    .raw-list ion-item h3 { font-size: 14px; font-weight: 600; }
  `],
})
export class HistoryDetailPage implements OnInit {
  private readonly historyService   = inject(HistoryService);
  private readonly route            = inject(ActivatedRoute);
  private readonly location         = inject(Location);
  private readonly notification     = inject(NotificationService);
  private readonly actionSheetCtrl  = inject(ActionSheetController);

  readonly detail    = signal<HistoryDetail | null>(null);
  readonly isLoading = signal(true);
  readonly showRaw   = signal(false);

  private sessionId = '';

  constructor() {
    addIcons({ trashOutline, eyeOutline, eyeOffOutline });
  }

  async ngOnInit(): Promise<void> {
    this.sessionId = this.route.snapshot.paramMap.get('id') ?? '';
    await this.loadDetail();
  }

  toggleRaw(): void {
    this.showRaw.update(v => !v);
  }

  async confirmDelete(): Promise<void> {
    const sheet = await this.actionSheetCtrl.create({
      header: '¿Eliminar este análisis?',
      buttons: [
        {
          text: 'Eliminar',
          role: 'destructive',
          handler: () => this.deleteSession(),
        },
        { text: 'Cancelar', role: 'cancel' },
      ],
    });
    await sheet.present();
  }

  private async loadDetail(): Promise<void> {
    this.isLoading.set(true);
    try {
      const data = await this.historyService.getDetail(this.sessionId);
      this.detail.set(data);
    } catch (err) {
      const appErr = err as AppError;
      if (appErr.status === 404) {
        this.notification.info('La sesión no está disponible.');
      } else {
        this.notification.error('No se pudo cargar el detalle.');
      }
      this.location.back();
    } finally {
      this.isLoading.set(false);
    }
  }

  private async deleteSession(): Promise<void> {
    try {
      await this.historyService.delete(this.sessionId);
      this.notification.success('Análisis eliminado.');
      this.location.back();
    } catch {
      this.notification.error('No se pudo eliminar el análisis.');
    }
  }
}
