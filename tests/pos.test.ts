import { describe, expect, it, beforeAll } from 'vitest';
import Database from 'better-sqlite3';
import { runMigrations } from '../electron/db/migrations';
import { seedAdmin } from '../electron/auth';
import { seedDemo } from '../electron/seed';
import { callService } from '../electron/pos';
import type { SessionUser } from '../shared/types';

let db: Database.Database;
let admin: SessionUser;
let cashier: SessionUser;
const call = (u: SessionUser, name: string, arg?: unknown) => callService(db, u, name, arg) as any; // eslint-disable-line @typescript-eslint/no-explicit-any

beforeAll(() => {
  db = new Database(':memory:');
  db.pragma('foreign_keys = ON');
  runMigrations(db);
  seedAdmin(db);
  seedDemo(db);
  admin = { id: 1, username: 'admin', name: 'Admin', role: 'admin', mustChangePassword: false };
  const c = db.prepare("SELECT id,name FROM users WHERE username='ahmed'").get() as { id: number; name: string };
  cashier = { id: c.id, username: 'ahmed', name: c.name, role: 'user', mustChangePassword: false };
});

describe('catalog', () => {
  it('is seeded and searchable', () => {
    const all = call(cashier, 'products.list', { pageSize: 500 });
    expect(all.total).toBeGreaterThanOrEqual(30);
    expect(call(cashier, 'products.list', { search: 'sneak' }).rows[0].name).toBe('Sneakers');
    expect(call(cashier, 'products.list', { filters: { stock: 'low' }, pageSize: 100 }).rows.length).toBeGreaterThan(0);
  });
  it('finds products by barcode or sku', () => {
    const p = call(cashier, 'products.list', { search: 'Jeans' }).rows[0];
    expect(call(cashier, 'products.byBarcode', p.barcode).id).toBe(p.id);
    expect(call(cashier, 'products.byBarcode', p.sku).id).toBe(p.id);
    expect(call(cashier, 'products.byBarcode', 'nope')).toBeNull();
  });
  it('validates products and enforces roles', () => {
    expect(() => call(cashier, 'products.save', { name: 'X', sku: 'X', price: 1 })).toThrow(/Not allowed/);
    expect(() => call(admin, 'products.save', { name: '', sku: 'x', price: 1 })).toThrow(/required/);
    expect(() => call(admin, 'products.save', { name: 'N', sku: 'x', price: -1 })).toThrow(/at least/);
    const p = call(admin, 'products.save', { name: 'Test', sku: 'T-1', barcode: '123', price: 5, cost: 2, stock: 3, min_stock: 1 });
    expect(() => call(admin, 'products.save', { name: 'Dup', sku: 'T-2', barcode: '123', price: 1 })).toThrow(/barcode is already/);
    expect(() => call(admin, 'products.save', { name: 'Dup', sku: 't-1', price: 1 })).toThrow(/SKU is already/);
    call(admin, 'inventory.adjust', { productId: p.id, delta: 7, reason: 'Delivery' });
    expect(call(admin, 'products.get', p.id).stock).toBe(10);
    expect(() => call(admin, 'inventory.adjust', { productId: p.id, delta: -11, reason: 'x' })).toThrow(/below zero/);
    expect(call(admin, 'inventory.movements', { filters: { product_id: p.id } }).total).toBe(2);
    expect(call(admin, 'products.remove', p.id)).toEqual({ deleted: true });
  });
});

describe('sales', () => {
  it('creates a sale with tax/discount, decrements stock, rolls back on failure', () => {
    const tee = call(cashier, 'products.list', { search: "Men's T-Shirt" }).rows[0];
    const jeans = call(cashier, 'products.list', { search: 'Jeans' }).rows[0];
    const before = tee.stock;
    const sale = call(cashier, 'sales.create', { items: [{ productId: tee.id, qty: 2 }, { productId: jeans.id, qty: 1 }], paymentMethod: 'cash', paid: 200, discount: 10 });
    const sub = Math.round((tee.price * 2 + jeans.price) * 100) / 100;
    expect(sale.subtotal).toBe(sub);
    expect(sale.tax).toBe(Math.round((sub - 10) * 0.14 * 100) / 100);
    expect(sale.total).toBe(Math.round((sub - 10 + sale.tax) * 100) / 100);
    expect(sale.change_due).toBe(Math.round((200 - sale.total) * 100) / 100);
    expect(call(cashier, 'products.get', tee.id).stock).toBe(before - 2);
    expect(() => call(cashier, 'sales.create', { items: [{ productId: tee.id, qty: 99999 }], paymentMethod: 'card' })).toThrow(/Not enough stock/);
    expect(() => call(cashier, 'sales.create', { items: [{ productId: tee.id, qty: 1 }], paymentMethod: 'cash', paid: 1 })).toThrow(/less than the total/);
    expect(() => call(cashier, 'sales.create', { items: [], paymentMethod: 'cash' })).toThrow(/empty/);
    expect(call(cashier, 'products.get', tee.id).stock).toBe(before - 2);
    expect(call(cashier, 'sales.byNumber', sale.number).id).toBe(sale.id);
  });
  it('percent discount and loyalty points', () => {
    const c = call(cashier, 'customers.save', { name: 'Test C', phone: '+20 100 000 1111', email: 'a@b.co' });
    const p = call(cashier, 'products.list', { search: 'Cap' }).rows[0];
    const s = call(cashier, 'sales.create', { items: [{ productId: p.id, qty: 4 }], paymentMethod: 'card', customerId: c.id, discount: 10, discountType: 'percent' });
    expect(s.discount).toBe(Math.round(p.price * 4 * 10) / 100);
    expect(call(cashier, 'customers.get', c.id).points).toBe(Math.floor(s.total / 10));
  });
  it('refunds partially then fully, restocking and capping', () => {
    const p = call(cashier, 'products.list', { search: 'Football' }).rows[0];
    const sale = call(cashier, 'sales.create', { items: [{ productId: p.id, qty: 3 }], paymentMethod: 'card', discount: 6 });
    const item = sale.items[0];
    expect(() => call(cashier, 'sales.refund', { saleId: sale.id, items: [{ saleItemId: item.id, qty: 1 }] })).toThrow(/Not allowed/);
    const r1 = call(admin, 'sales.refund', { saleId: sale.id, items: [{ saleItemId: item.id, qty: 1 }] });
    expect(r1.status).toBe('partial');
    expect(() => call(admin, 'sales.refund', { saleId: sale.id, items: [{ saleItemId: item.id, qty: 3 }] })).toThrow(/Cannot return/);
    const r2 = call(admin, 'sales.refund', { saleId: sale.id, items: [{ saleItemId: item.id, qty: 2 }] });
    expect(r2.status).toBe('refunded');
    expect(Math.abs(r2.refunded - r2.total)).toBeLessThan(0.011);
    expect(call(admin, 'products.get', p.id).stock).toBe(p.stock);
  });
});

describe('customers, dashboard, reports', () => {
  it('validates customers', () => {
    expect(() => call(cashier, 'customers.save', { name: 'X', email: 'bad' })).toThrow(/Email/);
    expect(() => call(cashier, 'customers.save', { name: '' })).toThrow(/required/);
    expect(call(cashier, 'customers.list', { search: 'sara' }).rows.length).toBe(1);
  });
  it('builds dashboard and report numbers', () => {
    const d = call(cashier, 'dashboard.summary');
    expect(d.week).toHaveLength(7);
    expect(d.today.orders).toBeGreaterThan(0);
    const rep = call(admin, 'reports.get', {});
    expect(rep.totals.orders).toBeGreaterThan(50);
    expect(rep.daily.length).toBeGreaterThan(20);
    expect(rep.byCategory.length).toBeGreaterThan(0);
    expect(rep.totals.profit).toBeGreaterThan(0);
    expect(() => call(cashier, 'reports.get', {})).toThrow(/Not allowed/);
  });
  it('lists sales with filters and sorting', () => {
    const r = call(cashier, 'sales.list', { filters: { method: 'card' }, sort: 'total', dir: 'desc', pageSize: 5 });
    expect(r.rows.length).toBe(5);
    expect(r.rows[0].total).toBeGreaterThanOrEqual(r.rows[1].total);
    expect(call(cashier, 'sales.list', { search: '#10005' }).rows[0].number).toBe(10005);
  });
  it('clears demo data (admin only)', () => {
    expect(() => call(cashier, 'maintenance.clearData', {})).toThrow(/Not allowed/);
    call(admin, 'maintenance.clearData', { scope: 'transactions' });
    expect(call(admin, 'sales.list', {}).total).toBe(0);
    expect(call(admin, 'settings.store').nextSaleNumber).toBe(1);
  });
});
