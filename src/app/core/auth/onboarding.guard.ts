import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

export const onboardingGuard: CanActivateFn = (_, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (auth.profileStatus() === 'new' && !state.url.startsWith('/onboarding')) {
    return router.createUrlTree(['/onboarding']);
  }

  if (auth.profileStatus() !== 'new' && state.url.startsWith('/onboarding')) {
    return router.createUrlTree(['/tabs/dashboard']);
  }

  return true;
};
