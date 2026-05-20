import { Component, Input, Output, EventEmitter, ChangeDetectionStrategy, inject } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { IonItem, IonInput, IonButton, IonNote } from '@ionic/angular/standalone';
import { UserProfile } from '../../../core/auth/auth.types';

@Component({
  selector: 'app-calibration',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, IonItem, IonInput, IonButton, IonNote],
  template: `
    <div class="calibration-section">
      <p class="section-label">Calibración BPM</p>

      @if (profile?.baseline_bpm != null) {
        <ion-note color="medium" class="current-bpm">
          BPM basal actual: <strong>{{ profile!.baseline_bpm }}</strong>
        </ion-note>
      }

      @if ((profile?.session_count ?? 0) < 5) {
        <ion-note color="medium">
          Necesitas al menos 5 análisis para recalibrar (tienes {{ profile?.session_count ?? 0 }}).
        </ion-note>
      } @else {
        <form [formGroup]="form" (ngSubmit)="submit()">
          <ion-item>
            <ion-input
              label="Nuevo BPM basal"
              labelPlacement="stacked"
              type="number"
              min="30"
              max="220"
              placeholder="30–220"
              formControlName="bpm"
              aria-label="Nuevo BPM basal">
            </ion-input>
          </ion-item>
          @if (form.get('bpm')?.touched && form.get('bpm')?.invalid) {
            <ion-note color="danger" class="field-error">BPM debe estar entre 30 y 220.</ion-note>
          }
          <ion-button
            type="submit"
            expand="block"
            class="calibrate-btn"
            [disabled]="form.invalid || isLoading">
            {{ isLoading ? 'Calibrando...' : 'Recalibrar' }}
          </ion-button>
        </form>
      }
    </div>
  `,
  styles: [`
    .calibration-section { padding: 8px 0; }
    .section-label { font-weight: 600; margin: 0 0 8px; }
    .current-bpm { display: block; margin-bottom: 8px; }
    .field-error { display: block; font-size: 12px; padding: 4px 8px; }
    .calibrate-btn { margin-top: 12px; }
  `],
})
export class CalibrationComponent {
  @Input() profile: UserProfile | null = null;
  @Input() isLoading = false;
  @Output() calibrate = new EventEmitter<number>();

  private readonly fb = inject(FormBuilder);

  readonly form = this.fb.group({
    bpm: [null as number | null, [Validators.required, Validators.min(30), Validators.max(220)]],
  });

  submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.calibrate.emit(this.form.value.bpm!);
    this.form.reset();
  }
}
