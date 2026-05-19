import { Component, ChangeDetectionStrategy, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { inject } from '@angular/core';
import {
  IonHeader, IonToolbar, IonTitle, IonContent, IonItem, IonLabel,
  IonInput, IonButton, IonNote, IonSpinner,
} from '@ionic/angular/standalone';
import { AuthService } from '../../../core/auth/auth.service';
import { ErrorMessagePipe } from '../../../shared/pipes/error-message.pipe';
import { AppError } from '../../../core/errors/app-error';

function passwordsMatch(control: AbstractControl): ValidationErrors | null {
  const password = control.get('password')?.value;
  const confirm  = control.get('confirm')?.value;
  return password && confirm && password !== confirm ? { mismatch: true } : null;
}

@Component({
  selector: 'app-register',
  templateUrl: 'register.page.html',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule, RouterLink, ErrorMessagePipe,
    IonHeader, IonToolbar, IonTitle, IonContent,
    IonItem, IonLabel, IonInput, IonButton, IonNote, IonSpinner,
  ],
})
export class RegisterPage {
  private readonly fb   = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly loading   = signal(false);
  readonly errorCode = signal<string | null>(null);

  readonly form = this.fb.group(
    {
      name:     ['', [Validators.required, Validators.minLength(2)]],
      email:    ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(8), Validators.pattern(/[^a-zA-Z0-9]/)]],
      confirm:  ['', Validators.required],
    },
    { validators: passwordsMatch }
  );

  get nameInvalid(): boolean {
    const c = this.form.get('name')!;
    return c.invalid && c.touched;
  }

  get emailInvalid(): boolean {
    const c = this.form.get('email')!;
    return c.invalid && c.touched;
  }

  get passwordInvalid(): boolean {
    const c = this.form.get('password')!;
    return c.invalid && c.touched;
  }

  get confirmInvalid(): boolean {
    return this.form.hasError('mismatch') && !!this.form.get('confirm')?.touched;
  }

  get passwordStrength(): 'weak' | 'medium' | 'strong' {
    const v = this.form.get('password')?.value ?? '';
    if (v.length < 8) return 'weak';
    if (/[^a-zA-Z0-9]/.test(v)) return 'strong';
    return 'medium';
  }

  async submit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.loading()) return;

    this.loading.set(true);
    this.errorCode.set(null);

    try {
      const { name, email, password } = this.form.getRawValue();
      await this.auth.register(email!, password!, name!);
      await this.router.navigateByUrl('/onboarding');
    } catch (err) {
      this.errorCode.set((err as AppError).code ?? 'NETWORK_ERROR');
    } finally {
      this.loading.set(false);
    }
  }
}
