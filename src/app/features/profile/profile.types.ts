export interface UserTag {
  id: number;
  name: string;
}

export interface UserContact {
  id: number;
  name: string;
  phone: string;
  email?: string | null;
  is_primary: boolean;
}
