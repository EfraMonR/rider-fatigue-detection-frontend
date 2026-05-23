export interface UserTag {
  id: string;   // hex UUID from backend
  name: string;
}

export interface UserContact {
  id: string;   // UUID
  name: string;
  email: string;
  phone?: string | null;
}
