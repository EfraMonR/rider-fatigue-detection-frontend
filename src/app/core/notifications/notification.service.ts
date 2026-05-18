import { Injectable } from '@angular/core';
import { Subject, Observable } from 'rxjs';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastMessage {
  text: string;
  type: ToastType;
  duration?: number;
}

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly _toast$ = new Subject<ToastMessage>();
  readonly toast$: Observable<ToastMessage> = this._toast$.asObservable();

  success(text: string, duration = 3000): void {
    this._toast$.next({ text, type: 'success', duration });
  }

  error(text: string, duration = 4000): void {
    this._toast$.next({ text, type: 'error', duration });
  }

  info(text: string, duration = 3000): void {
    this._toast$.next({ text, type: 'info', duration });
  }

  warning(text: string, duration = 3500): void {
    this._toast$.next({ text, type: 'warning', duration });
  }
}
