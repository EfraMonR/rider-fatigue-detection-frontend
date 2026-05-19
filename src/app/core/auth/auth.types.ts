export type ProfileStatus = 'new' | 'calibrating' | 'stable';

export interface AuthResponse {
  access_token: string;
  profile_status: ProfileStatus;
  session_count: number;
}

export interface UserProfile {
  id: string;
  email: string;
  name?: string;
  profile_status: ProfileStatus;
  session_count: number;
  baseline_bpm: number | null;
  created_at: string;
}
