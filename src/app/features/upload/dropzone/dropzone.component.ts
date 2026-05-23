import { Component, Input, Output, EventEmitter, ChangeDetectionStrategy, signal } from '@angular/core';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { cloudUploadOutline, documentOutline, closeCircleOutline } from 'ionicons/icons';

@Component({
  selector: 'app-dropzone',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonIcon],
  template: `
    <div
      class="dropzone"
      [class.drag-over]="isDragOver()"
      [class.has-file]="selectedFile()"
      role="button"
      tabindex="0"
      [attr.aria-label]="selectedFile() ? 'Archivo seleccionado: ' + selectedFile()!.name + '. Tocar para cambiar.' : 'Tocar para seleccionar archivo'"
      (click)="fileInput.click()"
      (keydown.enter)="fileInput.click()"
      (keydown.space)="fileInput.click()"
      (dragover)="onDragOver($event)"
      (dragleave)="onDragLeave()"
      (drop)="onDrop($event)">

      @if (!selectedFile()) {
        <ion-icon name="cloud-upload-outline" class="dz-icon"></ion-icon>
        <p class="dz-hint">Toca para seleccionar o arrastra un archivo aquí</p>
        <span class="dz-meta">Formatos aceptados: {{ accept }} — máx. {{ maxSizeMB }} MB</span>
      } @else {
        <ion-icon name="document-outline" class="dz-icon dz-icon--file"></ion-icon>
        <p class="dz-filename">{{ selectedFile()!.name }}</p>
        <span class="dz-meta">{{ fileSizeLabel }}</span>
      }

      <input
        #fileInput
        type="file"
        [accept]="accept"
        (change)="onFileChange($event)"
        hidden
        aria-hidden="true">
    </div>

    @if (selectedFile()) {
      <button class="clear-btn" (click)="clearFile($event)" aria-label="Quitar archivo">
        <ion-icon name="close-circle-outline"></ion-icon>
        Quitar
      </button>
    }
  `,
  styles: [`
    .dropzone {
      border: 2px dashed var(--ion-color-medium);
      border-radius: 14px;
      padding: 32px 16px;
      text-align: center;
      cursor: pointer;
      transition: border-color 0.2s, background 0.2s;
      min-height: 140px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 8px;
    }
    .dropzone.drag-over {
      border-color: var(--ion-color-primary);
      background: rgba(var(--ion-color-primary-rgb), 0.06);
    }
    .dropzone.has-file {
      border-color: var(--ion-color-success);
      background: rgba(var(--ion-color-success-rgb), 0.05);
    }
    .dz-icon { font-size: 40px; color: var(--ion-color-medium); }
    .dz-icon--file { color: var(--ion-color-success); }
    .dz-hint { font-size: 15px; margin: 0; color: var(--ion-color-dark); }
    .dz-filename { font-size: 15px; font-weight: 600; margin: 0; color: var(--ion-color-dark); word-break: break-all; }
    .dz-meta { font-size: 12px; color: var(--ion-color-medium); }
    .clear-btn {
      background: none;
      border: none;
      color: var(--ion-color-medium);
      font-size: 13px;
      display: flex;
      align-items: center;
      gap: 4px;
      margin-top: 8px;
      cursor: pointer;
      padding: 4px 8px;
      min-height: 44px;
    }
  `],
})
export class DropzoneComponent {
  @Input() accept = '.csv,.json';
  @Input() maxSizeMB = 10;
  @Output() fileSelected = new EventEmitter<File>();

  readonly isDragOver  = signal(false);
  readonly selectedFile = signal<File | null>(null);

  constructor() {
    addIcons({ cloudUploadOutline, documentOutline, closeCircleOutline });
  }

  get fileSizeLabel(): string {
    const f = this.selectedFile();
    if (!f) return '';
    const kb = f.size / 1024;
    return kb < 1024 ? `${kb.toFixed(1)} KB` : `${(kb / 1024).toFixed(2)} MB`;
  }

  onDragOver(e: DragEvent): void {
    e.preventDefault();
    this.isDragOver.set(true);
  }

  onDragLeave(): void {
    this.isDragOver.set(false);
  }

  onDrop(e: DragEvent): void {
    e.preventDefault();
    this.isDragOver.set(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) this.emitFile(file);
  }

  onFileChange(e: Event): void {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (file) this.emitFile(file);
  }

  clearFile(e: Event): void {
    e.stopPropagation();
    this.selectedFile.set(null);
  }

  reset(): void {
    this.selectedFile.set(null);
    this.isDragOver.set(false);
  }

  private emitFile(file: File): void {
    this.selectedFile.set(file);
    this.fileSelected.emit(file);
  }
}
