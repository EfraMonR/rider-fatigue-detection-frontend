import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { NetworkStatusService } from '../offline/network-status.service';

export const authGuard: CanActivateFn = async (_, state) => {
  const auth = inject(AuthService);
  const network = inject(NetworkStatusService);
  const router = inject(Router);

  if (!network.isOnline() && !auth.isAuthenticated()) {
    return router.createUrlTree(['/offline-dashboard']);
  }

  if (auth.isAuthenticated()) {
    return true;
  }

  const refreshed = await auth.refresh();
  if (refreshed) {
    await auth.loadProfile();
    return true;
  }

  return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};
