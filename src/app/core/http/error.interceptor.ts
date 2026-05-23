import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { AppError } from '../errors/app-error';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      const appError: AppError = {
        status: error.status,
        code: error.status === 0
          ? 'NETWORK_ERROR'
          : (error.error?.error_code ?? 'SERVER_UNAVAILABLE'),
        message: error.message,
        details: error.error as Record<string, unknown>,
      };
      return throwError(() => appError);
    })
  );
};
