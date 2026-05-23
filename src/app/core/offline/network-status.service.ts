import { Injectable } from '@angular/core';
import { BehaviorSubject, distinctUntilChanged, shareReplay } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { Network } from '@capacitor/network';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class NetworkStatusService {
  private readonly _subject = new BehaviorSubject<boolean>(true);
  private _poller: ReturnType<typeof setInterval> | null = null;

  readonly isOnline$ = this._subject.asObservable().pipe(
    distinctUntilChanged(),
    shareReplay(1)
  );

  readonly isOnline = toSignal(this.isOnline$, { initialValue: true });

  constructor() {
    this.init();
  }

  private async init(): Promise<void> {
    try {
      const status = await Network.getStatus();
      this._subject.next(status.connected);

      await Network.addListener('networkStatusChange', s => {
        this._subject.next(s.connected);
      });
    } catch {
      // Fallback for web environments where Capacitor isn't available
      this._subject.next(navigator.onLine);
      window.addEventListener('online', () => this._subject.next(true));
      window.addEventListener('offline', () => this._subject.next(false));
    }
  }

  startOfflinePoller(intervalMs = 10_000): void {
    if (this._poller) return;
    this._poller = setInterval(async () => {
      const online = await this.checkInitialConnectivity();
      if (online) this.stopOfflinePoller();
    }, intervalMs);
  }

  stopOfflinePoller(): void {
    if (this._poller) {
      clearInterval(this._poller);
      this._poller = null;
    }
  }

  async checkInitialConnectivity(): Promise<boolean> {
    try {
      const status = await Network.getStatus();
      if (!status.connected) return false;
    } catch {
      if (!navigator.onLine) return false;
    }

    // Validate real connectivity with a lightweight request
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2000);
      const res = await fetch(`${environment.apiUrl}/health`, {
        method: 'GET',
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      const online = res.ok;
      this._subject.next(online);
      return online;
    } catch {
      this._subject.next(false);
      return false;
    }
  }
}
