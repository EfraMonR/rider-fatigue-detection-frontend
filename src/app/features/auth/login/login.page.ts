import { Component, ChangeDetectionStrategy, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink, ActivatedRoute } from '@angular/router';
import { inject } from '@angular/core';
import {
  IonHeader, IonToolbar, IonTitle, IonContent, IonItem, IonLabel,
  IonInput, IonButton, IonNote, IonSpinner,
} from '@ionic/angular/standalone';
import { AuthService } from '../../../core/auth/auth.service';
import { ErrorMessagePipe } from '../../../shared/pipes/error-message.pipe';
import { AppError } from '../../../core/errors/app-error';

@Component({
  selector: 'app-login',
  templateUrl: 'login.page.html',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule, RouterLink, ErrorMessagePipe,
    IonHeader, IonToolbar, IonTitle, IonContent,
    IonItem, IonLabel, IonInput, IonButton, IonNote, IonSpinner,
  ],
})
export class LoginPage {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly loading = signal(false);
  readonly errorCode = signal<string | null>(null);

  readonly form = this.fb.group({
    email:    ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  get emailInvalid(): boolean {
    const c = this.form.get('email')!;
    return c.invalid && c.touched;
  }

  get passwordInvalid(): boolean {
    const c = this.form.get('password')!;
    return c.invalid && c.touched;
  }

  async submit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.loading()) return;

    this.loading.set(true);
    this.errorCode.set(null);

    try {
      const { email, password } = this.form.getRawValue();
      await this.auth.login(email!, password!);
      await this.auth.loadProfile();
      const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
      const target = this.auth.hasBaseline() ? (returnUrl ?? '/tabs/dashboard') : '/onboarding';
      await this.router.navigateByUrl(target);
    } catch (err) {
      this.errorCode.set((err as AppError).code ?? 'NETWORK_ERROR');
    } finally {
      this.loading.set(false);
    }
  }
}
