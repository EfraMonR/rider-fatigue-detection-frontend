import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../http/api.service';
import { AuthResponse, ProfileStatus, UserProfile } from './auth.types';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);

  private readonly _accessToken = signal<string | null>(null);
  private readonly _profileStatus = signal<ProfileStatus>('new');
  private readonly _sessionCount = signal<number>(0);
  private readonly _baselineBpm = signal<number | null>(null);

  isAuthenticated(): boolean {
    return this._accessToken() !== null;
  }

  profileStatus(): ProfileStatus {
    return this._profileStatus();
  }

  sessionCount(): number {
    return this._sessionCount();
  }

  baselineBpm(): number | null {
    return this._baselineBpm();
  }

  hasBaseline(): boolean {
    return this._baselineBpm() !== null;
  }

  getToken(): string | null {
    return this._accessToken();
  }

  async login(email: string, password: string): Promise<void> {
    const res = await firstValueFrom(
      this.api.post<AuthResponse>('/auth/login', { email, password })
    );
    this._accessToken.set(res.access_token);
    this._profileStatus.set(res.profile_status);
    this._sessionCount.set(res.session_count);
  }

  async register(email: string, password: string, name: string): Promise<void> {
    const res = await firstValueFrom(
      this.api.post<AuthResponse>('/auth/register', { email, password, name })
    );
    this._accessToken.set(res.access_token);
    this._profileStatus.set(res.profile_status);
    this._sessionCount.set(res.session_count);
  }

  async refresh(): Promise<boolean> {
    try {
      const res = await firstValueFrom(
        this.api.post<AuthResponse>('/auth/refresh', {})
      );
      this._accessToken.set(res.access_token);
      this._profileStatus.set(res.profile_status);
      this._sessionCount.set(res.session_count);
      return true;
    } catch {
      this._accessToken.set(null);
      return false;
    }
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.api.post('/auth/logout', {}));
    } catch { /* always clear local session regardless of backend response */ }
    this._accessToken.set(null);
    this._profileStatus.set('new');
    this._sessionCount.set(0);
    this._baselineBpm.set(null);
  }

  async loadProfile(): Promise<void> {
    const profile = await firstValueFrom(
      this.api.get<UserProfile>('/user/profile')
    );
    this._profileStatus.set(profile.profile_status);
    this._sessionCount.set(profile.session_count);
    this._baselineBpm.set(profile.baseline_bpm);
  }
}
