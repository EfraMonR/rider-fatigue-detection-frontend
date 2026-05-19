import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/http/api.service';
import { UserProfile } from '../../core/auth/auth.types';
import { UserTag, UserContact } from './profile.types';

@Injectable({ providedIn: 'root' })
export class ProfileService {
  private readonly api = inject(ApiService);

  getProfile(): Promise<UserProfile> {
    return firstValueFrom(this.api.get<UserProfile>('/user/profile'));
  }

  updateName(name: string): Promise<UserProfile> {
    return firstValueFrom(this.api.put<UserProfile>('/user/profile', { name }));
  }

  calibrate(baseline_bpm: number): Promise<UserProfile> {
    return firstValueFrom(this.api.put<UserProfile>('/user/profile/calibrate', { baseline_bpm }));
  }

  getTags(): Promise<UserTag[]> {
    return firstValueFrom(this.api.get<UserTag[]>('/user/tags'));
  }

  createTag(name: string): Promise<UserTag> {
    return firstValueFrom(this.api.post<UserTag>('/user/tags', { name }));
  }

  deleteTag(id: number): Promise<void> {
    return firstValueFrom(this.api.delete<void>(`/user/tags/${id}`));
  }

  getContacts(): Promise<UserContact[]> {
    return firstValueFrom(this.api.get<UserContact[]>('/user/contacts'));
  }

  createContact(data: Omit<UserContact, 'id'>): Promise<UserContact> {
    return firstValueFrom(this.api.post<UserContact>('/user/contacts', data));
  }

  updateContact(id: number, data: Partial<Omit<UserContact, 'id'>>): Promise<UserContact> {
    return firstValueFrom(this.api.put<UserContact>(`/user/contacts/${id}`, data));
  }

  deleteContact(id: number): Promise<void> {
    return firstValueFrom(this.api.delete<void>(`/user/contacts/${id}`));
  }
}
