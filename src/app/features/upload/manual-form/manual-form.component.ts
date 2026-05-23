import { Component, Input, Output, EventEmitter, ChangeDetectionStrategy, inject } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, FormArray, FormGroup, Validators } from '@angular/forms';
import { IonItem, IonInput, IonButton, IonIcon, IonNote } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { addOutline, trashOutline, sendOutline } from 'ionicons/icons';
import { ManualInputSeries } from '../../analysis/analysis.types';

export interface ManualFormValue {
  series: ManualInputSeries[];
}

@Component({
  selector: 'app-manual-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, IonItem, IonInput, IonButton, IonIcon, IonNote],
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()">

      <p class="bpm-hint">Ingresa tus <strong>pulsaciones por minuto (BPM)</strong> — puedes medirlas con un reloj inteligente o sensor cardíaco.</p>

      <div formArrayName="series" class="series-list">
        @for (row of seriesArray.controls; track $index; let i = $index) {
          <div [formGroupName]="i" class="series-row">
            <span class="row-num">{{ i + 1 }}</span>

            <ion-item class="row-field">
              <ion-input
                label="Fecha y hora"
                labelPlacement="stacked"
                type="datetime-local"
                step="1"
                formControlName="datetime"
                [attr.aria-label]="'Fecha y hora fila ' + (i + 1)">
              </ion-input>
            </ion-item>

            <ion-item class="row-field">
              <ion-input
                label="BPM"
                labelPlacement="stacked"
                type="number"
                min="30"
                max="220"
                placeholder="30–220"
                formControlName="bpm"
                [attr.aria-label]="'BPM fila ' + (i + 1)">
              </ion-input>
            </ion-item>

            @if (seriesArray.length > 1) {
              <ion-button
                fill="clear"
                color="danger"
                (click)="removeRow(i)"
                [attr.aria-label]="'Eliminar fila ' + (i + 1)">
                <ion-icon name="trash-outline" slot="icon-only"></ion-icon>
              </ion-button>
            }
          </div>

          @if (isRowInvalid(i)) {
            <ion-note color="danger" class="row-error">
              BPM debe ser entre 30 y 220. Fecha y hora son requeridas.
            </ion-note>
          }
        }
      </div>

      <ion-button
        fill="outline"
        expand="block"
        class="add-btn"
        (click)="addRow()"
        [disabled]="seriesArray.length >= 50 || lastRowBpmEmpty()"
        aria-label="Agregar fila">
        <ion-icon name="add-outline" slot="start"></ion-icon>
        Agregar fila
      </ion-button>

      <ion-button
        type="submit"
        expand="block"
        color="secondary"
        class="submit-btn"
        [disabled]="form.invalid || isLoading">
        @if (isLoading) {
          Analizando...
        } @else {
          <ion-icon name="send-outline" slot="start"></ion-icon>
          Analizar
        }
      </ion-button>
    </form>
  `,
  styles: [`
    .bpm-hint { font-size: 13px; color: var(--ion-color-medium); margin: 0 0 12px; line-height: 1.4; }
    .series-list { margin-bottom: 12px; }
    .series-row {
      display: grid;
      grid-template-columns: 24px 1.5fr 1fr auto;
      align-items: center;
      gap: 4px;
      margin-bottom: 4px;
    }
    .row-num { font-size: 12px; color: var(--ion-color-medium); text-align: center; }
    .row-field { --padding-start: 0; --inner-padding-end: 0; flex: 1; }
    .row-error { display: block; font-size: 12px; padding: 0 8px 8px; }
    .add-btn { margin-bottom: 8px; }
    .submit-btn { margin-top: 8px; }
  `],
})
export class ManualFormComponent {
  @Input() isLoading = false;
  @Output() submitForm = new EventEmitter<ManualFormValue>();

  private readonly fb = inject(FormBuilder);

  readonly form = this.fb.group({
    series: this.fb.array([this.createRow()]),
  });

  get seriesArray(): FormArray {
    return this.form.get('series') as FormArray;
  }

  constructor() {
    addIcons({ addOutline, trashOutline, sendOutline });
  }

  lastRowBpmEmpty(): boolean {
    const last = this.seriesArray.at(this.seriesArray.length - 1) as FormGroup;
    const bpm = last.get('bpm')?.value;
    return bpm === null || bpm === '';
  }

  reset(): void {
    this.seriesArray.clear();
    this.seriesArray.push(this.createRow());
  }

  addRow(): void {
    if (this.seriesArray.length < 50) {
      this.seriesArray.push(this.createRow());
    }
  }

  removeRow(index: number): void {
    if (this.seriesArray.length > 1) {
      this.seriesArray.removeAt(index);
    }
  }

  isRowInvalid(index: number): boolean {
    const row = this.seriesArray.at(index) as FormGroup;
    return row.touched && row.invalid;
  }

  submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    const series: ManualInputSeries[] = this.seriesArray.value.map((r: { datetime: string; bpm: string | number }) => ({
      timestamp: `${r.datetime}Z`,
      bpm: Number(r.bpm),
    }));
    this.submitForm.emit({ series });
  }

  private createRow(): FormGroup {
    const now = new Date();
    // Format as YYYY-MM-DDTHH:MM:SS for datetime-local with step="1"
    const pad = (n: number) => String(n).padStart(2, '0');
    const datetime = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
    return this.fb.group({
      datetime: [datetime, Validators.required],
      bpm:      [null, [Validators.required, Validators.min(30), Validators.max(220)]],
    });
  }
}
