export type Role = 'STAFF' | 'MANAGER' | 'ADMIN';
export type CollectionStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface User {
  id: number;
  login_id: string;
  name: string;
  role: Role;
  active?: boolean;
}

export interface Category {
  id: number;
  name: string;
  active: boolean;
}

export interface Collection {
  id: number;
  amount: number;
  status: CollectionStatus;
  remark?: string | null;
  note?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  photo_url: string;
  created_at: string;
  decided_at?: string | null;
  staff: User;
  category: Category;
  decided_by?: User | null;
}

export interface CollectionPage {
  items: Collection[];
  total: number;
  page: number;
  page_size: number;
}

export interface StatusCount {
  amount: number;
  count: number;
}

export interface Stats {
  all_time: StatusCount;
  approved: StatusCount;
  pending: StatusCount;
  rejected: StatusCount;
  today_approved: StatusCount;
  month_approved: StatusCount;
}
