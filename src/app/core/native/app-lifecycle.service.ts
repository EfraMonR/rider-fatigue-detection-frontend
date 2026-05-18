import { Injectable } from '@angular/core';
import { Subject, Observable } from 'rxjs';
import { filter } from 'rxjs/operators';
import { App } from '@capacitor/app';

export type AppState = 'foreground' | 'background';

@Injectable({ providedIn: 'root' })
export class AppLifecycleService {
  private readonly _state$ = new Subject<AppState>();

  readonly foreground$: Observable<void> = this._state$.pipe(
    filter(s => s === 'foreground'),
    // map to void
    filter(() => true)
  ) as unknown as Observable<void>;

  readonly background$: Observable<void> = this._state$.pipe(
    filter(s => s === 'background'),
    filter(() => true)
  ) as unknown as Observable<void>;

  constructor() {
    App.addListener('appStateChange', ({ isActive }) => {
      this._state$.next(isActive ? 'foreground' : 'background');
    });
  }
}
