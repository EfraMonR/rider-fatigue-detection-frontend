import { Component, OnInit, ChangeDetectionStrategy, signal, inject } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import {
  IonItem, IonInput, IonButton, IonIcon, IonNote, IonBadge, IonLabel, IonToggle,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { addOutline, trashOutline, createOutline, checkmarkOutline, closeOutline } from 'ionicons/icons';
import { ProfileService } from '../profile.service';
import { NotificationService } from '../../../core/notifications/notification.service';
import { getErrorMessage } from '../../../core/errors/error-dictionary';
import { UserContact } from '../profile.types';

@Component({
  selector: 'app-contacts-manager',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    IonItem, IonInput, IonButton, IonIcon, IonNote, IonBadge, IonLabel, IonToggle,
  ],
  template: `
    <div class="contacts-section">
      <p class="section-label">Contactos de confianza</p>

      @for (contact of contacts(); track contact.id) {
        <div class="contact-card">
          @if (editingId() === contact.id) {
            <form [formGroup]="editForm" (ngSubmit)="saveEdit(contact.id)" class="contact-form">
              <ion-item>
                <ion-input label="Nombre" labelPlacement="stacked" formControlName="name"></ion-input>
              </ion-item>
              <ion-item>
                <ion-input label="Teléfono" labelPlacement="stacked" type="tel" formControlName="phone"></ion-input>
              </ion-item>
              <ion-item>
                <ion-input label="Email (opcional)" labelPlacement="stacked" type="email" formControlName="email"></ion-input>
              </ion-item>
              <ion-item>
                <ion-label>Contacto principal</ion-label>
                <ion-toggle formControlName="is_primary" slot="end"></ion-toggle>
              </ion-item>
              <div class="form-actions">
                <ion-button type="submit" size="small" [disabled]="editForm.invalid || isSaving()">
                  <ion-icon name="checkmark-outline" slot="start"></ion-icon>
                  Guardar
                </ion-button>
                <ion-button fill="outline" size="small" color="medium" (click)="cancelEdit()">
                  <ion-icon name="close-outline" slot="start"></ion-icon>
                  Cancelar
                </ion-button>
              </div>
            </form>
          } @else {
            <div class="contact-row">
              <div class="contact-info">
                <span class="contact-name">{{ contact.name }}</span>
                @if (contact.is_primary) {
                  <ion-badge color="primary" class="primary-badge">Principal</ion-badge>
                }
                <span class="contact-phone">{{ contact.phone }}</span>
              </div>
              <div class="contact-actions">
                <ion-button fill="clear" size="small" (click)="startEdit(contact)" aria-label="Editar contacto">
                  <ion-icon name="create-outline" slot="icon-only"></ion-icon>
                </ion-button>
                @if (deletingId() === contact.id) {
                  <ion-button size="small" color="danger" (click)="confirmDelete(contact.id)">
                    Confirmar
                  </ion-button>
                  <ion-button fill="outline" size="small" (click)="deletingId.set(null)">
                    No
                  </ion-button>
                } @else {
                  <ion-button fill="clear" size="small" color="danger" (click)="deletingId.set(contact.id)" aria-label="Eliminar contacto">
                    <ion-icon name="trash-outline" slot="icon-only"></ion-icon>
                  </ion-button>
                }
              </div>
            </div>
          }
        </div>
      } @empty {
        <ion-note color="medium" class="empty-note">No tenés contactos registrados.</ion-note>
      }

      @if (showAddForm()) {
        <form [formGroup]="addForm" (ngSubmit)="addContact()" class="contact-form add-form">
          <p class="form-title">Nuevo contacto</p>
          <ion-item>
            <ion-input label="Nombre *" labelPlacement="stacked" formControlName="name"></ion-input>
          </ion-item>
          <ion-item>
            <ion-input label="Teléfono *" labelPlacement="stacked" type="tel" formControlName="phone"></ion-input>
          </ion-item>
          <ion-item>
            <ion-input label="Email (opcional)" labelPlacement="stacked" type="email" formControlName="email"></ion-input>
          </ion-item>
          <ion-item>
            <ion-label>Contacto principal</ion-label>
            <ion-toggle formControlName="is_primary" slot="end"></ion-toggle>
          </ion-item>
          <div class="form-actions">
            <ion-button type="submit" expand="block" [disabled]="addForm.invalid || isSaving()">
              {{ isSaving() ? 'Guardando...' : 'Guardar contacto' }}
            </ion-button>
            <ion-button fill="outline" expand="block" color="medium" (click)="showAddForm.set(false)">
              Cancelar
            </ion-button>
          </div>
        </form>
      } @else {
        <ion-button fill="outline" expand="block" class="add-btn" (click)="showAddForm.set(true)">
          <ion-icon name="add-outline" slot="start"></ion-icon>
          Agregar contacto
        </ion-button>
      }
    </div>
  `,
  styles: [`
    .contacts-section { padding: 8px 0; }
    .section-label { font-weight: 600; margin: 0 0 8px; }
    .contact-card { border: 1px solid var(--ion-color-light-shade); border-radius: 8px; padding: 8px; margin-bottom: 8px; }
    .contact-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
    .contact-info { display: flex; flex-direction: column; gap: 2px; flex: 1; }
    .contact-name { font-weight: 500; }
    .contact-phone { font-size: 13px; color: var(--ion-color-medium); }
    .primary-badge { margin-left: 6px; font-size: 11px; }
    .contact-actions { display: flex; align-items: center; flex-shrink: 0; }
    .contact-form { padding: 4px 0; }
    .form-title { font-weight: 500; margin: 0 0 8px; }
    .form-actions { display: flex; flex-direction: column; gap: 8px; margin-top: 12px; }
    .empty-note { display: block; margin-bottom: 12px; }
    .add-btn { margin-top: 8px; }
    .add-form { margin-top: 12px; }
  `],
})
export class ContactsManagerComponent implements OnInit {
  private readonly profileService = inject(ProfileService);
  private readonly notification   = inject(NotificationService);
  private readonly fb             = inject(FormBuilder);

  readonly contacts    = signal<UserContact[]>([]);
  readonly editingId   = signal<number | null>(null);
  readonly deletingId  = signal<number | null>(null);
  readonly showAddForm = signal(false);
  readonly isSaving    = signal(false);

  readonly editForm = this.fb.group({
    name:       ['', Validators.required],
    phone:      ['', Validators.required],
    email:      [''],
    is_primary: [false],
  });

  readonly addForm = this.fb.group({
    name:       ['', Validators.required],
    phone:      ['', Validators.required],
    email:      [''],
    is_primary: [false],
  });

  constructor() {
    addIcons({ addOutline, trashOutline, createOutline, checkmarkOutline, closeOutline });
  }

  async ngOnInit(): Promise<void> {
    try {
      this.contacts.set(await this.profileService.getContacts());
    } catch {
      this.notification.error('No se pudieron cargar los contactos.');
    }
  }

  startEdit(contact: UserContact): void {
    this.deletingId.set(null);
    this.editingId.set(contact.id);
    this.editForm.patchValue({
      name:       contact.name,
      phone:      contact.phone,
      email:      contact.email ?? '',
      is_primary: contact.is_primary,
    });
  }

  cancelEdit(): void {
    this.editingId.set(null);
  }

  async saveEdit(id: number): Promise<void> {
    this.editForm.markAllAsTouched();
    if (this.editForm.invalid) return;
    this.isSaving.set(true);
    try {
      const updated = await this.profileService.updateContact(id, {
        name:       this.editForm.value.name!,
        phone:      this.editForm.value.phone!,
        email:      this.editForm.value.email || undefined,
        is_primary: this.editForm.value.is_primary ?? false,
      });
      this.contacts.update(cs => cs.map(c => c.id === id ? updated : c));
      this.editingId.set(null);
    } catch (err: any) {
      this.notification.error(getErrorMessage(err?.code ?? 'CONTACT_NOT_FOUND'));
    } finally {
      this.isSaving.set(false);
    }
  }

  async confirmDelete(id: number): Promise<void> {
    try {
      await this.profileService.deleteContact(id);
      this.contacts.update(cs => cs.filter(c => c.id !== id));
      this.deletingId.set(null);
    } catch (err: any) {
      this.notification.error(getErrorMessage(err?.code ?? 'CONTACT_NOT_FOUND'));
    }
  }

  async addContact(): Promise<void> {
    this.addForm.markAllAsTouched();
    if (this.addForm.invalid) return;
    this.isSaving.set(true);
    try {
      const contact = await this.profileService.createContact({
        name:       this.addForm.value.name!,
        phone:      this.addForm.value.phone!,
        email:      this.addForm.value.email || undefined,
        is_primary: this.addForm.value.is_primary ?? false,
      });
      this.contacts.update(cs => [...cs, contact]);
      this.addForm.reset({ is_primary: false });
      this.showAddForm.set(false);
    } catch (err: any) {
      this.notification.error(getErrorMessage(err?.code));
    } finally {
      this.isSaving.set(false);
    }
  }
}
