import { call } from './api';
import type { ListQuery, ListResult } from '../../shared/types';

/** Calls a MallPOS business action in the main process (see electron/pos.ts for the list). */
export const pos = <T = unknown>(name: string, arg?: unknown) => call<T>('pos:call', { name, arg });
export const posList = <T = Record<string, unknown>>(name: string) => (q: ListQuery) => pos<ListResult<T>>(name, q);

export interface Category { id: number; name: string; icon: string; sort: number; product_count?: number }
export interface Product {
  id: number; sku: string; barcode: string | null; name: string; category_id: number | null; category: string | null;
  price: number; cost: number; stock: number; min_stock: number; image: string | null; emoji: string | null; active: number;
}
export interface Customer {
  id: number; name: string; phone: string | null; email: string | null; notes: string | null; points: number; discount_pct: number;
  created_at: string; orders?: number; spent?: number;
}
export type PayMethod = 'cash' | 'card' | 'wallet';
export interface SaleItem { id: number; sale_id: number; product_id: number | null; name: string; sku: string | null; price: number; cost: number; qty: number; returned_qty: number }
export interface Sale {
  id: number; number: number; created_at: string; user_id: number | null; customer_id: number | null; subtotal: number; discount: number;
  tax_rate: number; tax: number; total: number; payment_method: PayMethod; paid: number; change_due: number;
  status: 'completed' | 'partial' | 'refunded'; refunded: number; store: string | null;
  cashier?: string | null; customer?: string | null; items_count?: number; items?: SaleItem[];
}
export interface StoreSettings {
  storeName: string; storeAddress: string; storePhone: string; currency: string; taxRate: number; receiptFooter: string;
  loyaltyPerUnit: number; nextSaleNumber: number;
}
export interface Movement { id: number; product_id: number; delta: number; reason: string; ref: string | null; created_at: string; balance: number; product: string; sku: string; user: string | null }
export interface InventorySummary { products: number; units: number; cost_value: number; retail_value: number; low: number; out: number }
export interface Report {
  from: string; to: string;
  totals: { orders: number; gross: number; discounts: number; tax: number; total: number; refunds: number; netRevenue: number; cogs: number; profit: number; units: number; avgOrder: number };
  daily: { day: string; orders: number; revenue: number }[];
  byMethod: { method: PayMethod; orders: number; total: number }[];
  byCategory: { category: string; units: number; revenue: number }[];
  topProducts: { name: string; units: number; revenue: number }[];
  byCashier: { cashier: string; orders: number; total: number }[];
}
