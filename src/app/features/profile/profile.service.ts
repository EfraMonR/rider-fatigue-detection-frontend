import { Injectable, inject } from '@angular/core';
import { firstValueFrom, map } from 'rxjs';
import { ApiService } from '../../core/http/api.service';
import { UserProfile } from '../../core/auth/auth.types';
import { UserTag, UserContact } from './profile.types';

@Injectable({ providedIn: 'root' })
export class ProfileService {
  private readonly api = inject(ApiService);

  getProfile(): Promise<UserProfile> {
    return firstValueFrom(this.api.get<UserProfile>('/user/profile'));
  }

  calibrate(baseline_bpm: number): Promise<UserProfile> {
    return firstValueFrom(this.api.put<UserProfile>('/user/profile/calibrate', { baseline_bpm }));
  }

  // Backend returns { tags: UserTag[] } — unwrap here
  getTags(): Promise<UserTag[]> {
    return firstValueFrom(
      this.api.get<{ tags: UserTag[] }>('/user/tags').pipe(map(r => r.tags))
    );
  }

  createTag(name: string): Promise<UserTag> {
    return firstValueFrom(this.api.post<UserTag>('/user/tags', { name }));
  }

  deleteTag(id: string): Promise<void> {
    return firstValueFrom(this.api.delete<void>(`/user/tags/${id}`));
  }

  // Backend ContactIn: { name, email (required), phone? }
  getContacts(): Promise<UserContact[]> {
    return firstValueFrom(this.api.get<UserContact[]>('/user/contacts'));
  }

  createContact(data: { name: string; email: string; phone?: string | null }): Promise<UserContact> {
    return firstValueFrom(this.api.post<UserContact>('/user/contacts', data));
  }

  updateContact(id: string, data: { name?: string; email?: string; phone?: string | null }): Promise<UserContact> {
    return firstValueFrom(this.api.put<UserContact>(`/user/contacts/${id}`, data));
  }

  deleteContact(id: string): Promise<void> {
    return firstValueFrom(this.api.delete<void>(`/user/contacts/${id}`));
  }
}
