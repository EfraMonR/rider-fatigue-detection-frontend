import { Component, OnInit, ChangeDetectionStrategy, signal, inject } from '@angular/core';
import { IonItem, IonInput, IonButton, IonIcon, IonNote, IonChip, IonLabel } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { addOutline, closeOutline } from 'ionicons/icons';
import { ProfileService } from '../profile.service';
import { NotificationService } from '../../../core/notifications/notification.service';
import { getErrorMessage } from '../../../core/errors/error-dictionary';
import { UserTag } from '../profile.types';

@Component({
  selector: 'app-tags-manager',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonItem, IonInput, IonButton, IonIcon, IonNote, IonChip, IonLabel],
  template: `
    <div class="tags-section">
      <p class="section-label">Mis etiquetas</p>

      <div class="tags-list">
        @for (tag of tags(); track tag.id) {
          <ion-chip>
            <ion-label>{{ tag.name }}</ion-label>
            <ion-icon
              name="close-outline"
              (click)="deleteTag(tag.id)"
              [attr.aria-label]="'Eliminar etiqueta ' + tag.name">
            </ion-icon>
          </ion-chip>
        } @empty {
          <ion-note color="medium">No tienes etiquetas. Agrega una a continuación.</ion-note>
        }
      </div>

      <ion-item class="add-input">
        <ion-input
          label="Nueva etiqueta"
          labelPlacement="stacked"
          placeholder="Ej: madrugada, lluvia, ciudad..."
          [value]="newTagName()"
          [maxlength]="50"
          (ionInput)="newTagName.set($any($event).detail.value ?? '')"
          aria-label="Nueva etiqueta">
        </ion-input>
      </ion-item>

      <ion-button
        fill="outline"
        expand="block"
        class="add-btn"
        [disabled]="!newTagName().trim() || isAdding()"
        (click)="addTag()">
        <ion-icon name="add-outline" slot="start"></ion-icon>
        {{ isAdding() ? 'Agregando...' : 'Agregar etiqueta' }}
      </ion-button>
    </div>
  `,
  styles: [`
    .tags-section { padding: 8px 0; }
    .section-label { font-weight: 600; margin: 0 0 8px; }
    .tags-list { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 12px; min-height: 36px; }
    .add-input { --padding-start: 0; margin-bottom: 8px; }
    .add-btn { margin-top: 4px; }
  `],
})
export class TagsManagerComponent implements OnInit {
  private readonly profileService = inject(ProfileService);
  private readonly notification   = inject(NotificationService);

  readonly tags      = signal<UserTag[]>([]);
  readonly newTagName = signal('');
  readonly isAdding   = signal(false);

  constructor() {
    addIcons({ addOutline, closeOutline });
  }

  async ngOnInit(): Promise<void> {
    try {
      this.tags.set(await this.profileService.getTags());
    } catch {
      this.notification.error('No se pudieron cargar las etiquetas.');
    }
  }

  async addTag(): Promise<void> {
    const name = this.newTagName().trim();
    if (!name) return;
    this.isAdding.set(true);
    try {
      const tag = await this.profileService.createTag(name);
      this.tags.update(t => [...t, tag]);
      this.newTagName.set('');
    } catch (err: any) {
      this.notification.error(getErrorMessage(err?.code ?? 'TAG_ALREADY_EXISTS'));
    } finally {
      this.isAdding.set(false);
    }
  }

  async deleteTag(id: string): Promise<void> {
    try {
      await this.profileService.deleteTag(id);
      this.tags.update(t => t.filter(tag => tag.id !== id));
    } catch (err: any) {
      this.notification.error(getErrorMessage(err?.code ?? 'TAG_NOT_FOUND'));
    }
  }
}
