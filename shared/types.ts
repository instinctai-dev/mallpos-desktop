export type Role = 'admin' | 'manager' | 'user';
export const ROLES: Role[] = ['admin', 'manager', 'user'];

export interface SessionUser {
  id: number;
  username: string;
  name: string;
  role: Role;
  mustChangePassword: boolean;
}

export interface ListQuery {
  search?: string;
  sort?: string;
  dir?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
  filters?: Record<string, string | number | null>;
}

export interface ListResult<T = Record<string, unknown>> {
  rows: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** Envelope returned by every IPC call. Errors never throw across the bridge. */
export type IpcResult<T = unknown> = { ok: true; data: T } | { ok: false; error: string; code?: string };

export interface ReceiptData {
  title: string;
  subtitle?: string;
  lines: { label: string; qty?: number; price?: number }[];
  /** Extra summary rows printed above the total (subtotal, discount, tax...). */
  rows?: { label: string; value: string }[];
  /** Small lines under the title (receipt no., cashier, date). */
  meta?: string[];
  total?: number;
  totalLabel?: string;
  currency?: string;
  footer?: string;
  rtl?: boolean;
}
