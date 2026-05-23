import { HttpInterceptorFn, HttpContext, HttpContextToken, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { from } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { NotificationService } from '../notifications/notification.service';

const IS_RETRY = new HttpContextToken<boolean>(() => false);

const AUTH_PATHS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout'];

function isAuthPath(url: string): boolean {
  return AUTH_PATHS.some(p => url.includes(p));
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const notify = inject(NotificationService);

  const token = auth.getToken();
  const authReq = token && !isAuthPath(req.url)
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : req;

  return next(authReq).pipe(
    catchError((error: HttpErrorResponse | { status: number; code: string }) => {
      const status = (error as HttpErrorResponse).status ?? (error as { status: number }).status;

      if (status === 401 && !isAuthPath(req.url) && !req.context.get(IS_RETRY)) {
        return from(auth.refresh()).pipe(
          switchMap(refreshed => {
            if (refreshed) {
              const retryReq = req.clone({
                setHeaders: { Authorization: `Bearer ${auth.getToken()!}` },
                context: new HttpContext().set(IS_RETRY, true),
              });
              return next(retryReq);
            }
            notify.error('Tu sesión expiró. Por favor, vuelve a ingresar.');
            router.navigate(['/login'], { queryParams: { returnUrl: router.url } });
            return throwError(() => error);
          })
        );
      }

      return throwError(() => error);
    })
  );
};
