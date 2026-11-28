/* eslint-disable @typescript-eslint/no-explicit-any */
// MallPOS business logic: catalog, stock, customers, sales, refunds, dashboard and reports.
// Every service is a plain function (db, args, user) so it can be unit-tested without Electron.
import type Database from 'better-sqlite3';
import type { ListQuery, ListResult, Role, SessionUser } from '../shared/types';

type Row = Record<string, any>;
export const r2 = (n: number) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const nowIso = () => new Date().toISOString();
const fail = (msg: string): never => { throw new Error(msg); };

export interface Ctx { db: Database.Database; user: SessionUser }
type Service = { roles?: Role[]; run: (c: Ctx, a: any) => unknown };
const MANAGE: Role[] = ['admin', 'manager'];

export function getSettings(db: Database.Database) {
  const raw = Object.fromEntries((db.prepare('SELECT key,value FROM settings').all() as { key: string; value: string }[]).map((r) => [r.key, r.value]));
  return {
    storeName: raw.storeName ?? 'Store', storeAddress: raw.storeAddress ?? '', storePhone: raw.storePhone ?? '',
    currency: raw.currency ?? '$', taxRate: Number(raw.taxRate ?? 14) || 0, receiptFooter: raw.receiptFooter ?? '',
    loyaltyPerUnit: Number(raw.loyaltyPerUnit ?? 10) || 10, nextSaleNumber: Number(raw.nextSaleNumber ?? 10001) || 10001
  };
}

const likeArg = (q: unknown) => '%' + String(q).trim().replace(/[%_\\]/g, (m) => '\\' + m) + '%';
const needStr = (v: unknown, label: string, max = 120) => {
  const s = String(v ?? '').trim();
  if (!s) fail(label + ' is required');
  if (s.length > max) fail(label + ' is too long');
  return s;
};
const num = (v: unknown, label: string, o: { min?: number; int?: boolean } = {}) => {
  const n = Number(v);
  if (v === '' || v === null || v === undefined || !Number.isFinite(n)) fail(label + ' must be a number');
  if (o.min !== undefined && n < o.min) fail(`${label} must be at least ${o.min}`);
  if (o.int && !Number.isInteger(n)) fail(label + ' must be a whole number');
  return n;
};

/** Generic server-side search/sort/pagination over a base SELECT. `sorts` whitelists sortable expressions. */
function paged(db: Database.Database, base: string, where: string[], args: unknown[], q: ListQuery, sorts: Record<string, string>, defaultSort: string): ListResult<Row> {
  const pageSize = Math.min(Math.max(Number(q.pageSize) || 10, 1), 500);
  const page = Math.max(Number(q.page) || 1, 1);
  const w = where.length ? ' WHERE ' + where.join(' AND ') : '';
  const sortExpr = (q.sort && sorts[q.sort]) || sorts[defaultSort];
  const dir = (q.sort && sorts[q.sort] ? q.dir : 'desc') === 'asc' ? 'ASC' : 'DESC';
  const total = (db.prepare(`SELECT COUNT(*) n FROM (${base}${w})`).get(...args) as { n: number }).n;
  const rows = db.prepare(`${base}${w} ORDER BY ${sortExpr} ${dir}, 1 DESC LIMIT ? OFFSET ?`).all(...args, pageSize, (page - 1) * pageSize) as Row[];
  return { rows, total, page, pageSize };
}

function addMovement(db: Database.Database, productId: number, delta: number, reason: string, ref: string | null, userId: number | null) {
  const p = db.prepare('SELECT stock FROM products WHERE id=?').get(productId) as { stock: number };
  db.prepare('INSERT INTO stock_movements(product_id,delta,reason,ref,user_id,created_at,balance) VALUES(?,?,?,?,?,?,?)')
    .run(productId, delta, reason, ref, userId, nowIso(), p.stock);
}

const PRODUCT_SELECT = `SELECT p.*, c.name AS category FROM products p LEFT JOIN categories c ON c.id = p.category_id`;

function saleFull(db: Database.Database, id: number): Row | null {
  const s = db.prepare(`SELECT s.*, u.name AS cashier, c.name AS customer FROM sales s LEFT JOIN users u ON u.id=s.user_id
    LEFT JOIN customers c ON c.id=s.customer_id WHERE s.id=?`).get(id) as Row | undefined;
  if (!s) return null;
  s.items = db.prepare('SELECT * FROM sale_items WHERE sale_id=? ORDER BY id').all(id);
  s.returns = db.prepare('SELECT * FROM returns WHERE sale_id=? ORDER BY id').all(id);
  return s;
}

const dayRange = (d = new Date()): [string, string] => {
  const a = new Date(d); a.setHours(0, 0, 0, 0);
  const b = new Date(a); b.setDate(b.getDate() + 1);
  return [a.toISOString(), b.toISOString()];
};

export const services: Record<string, Service> = {
  // ---- store settings ----
  'settings.store': { run: ({ db }) => getSettings(db) },
  'settings.saveStore': {
    roles: MANAGE,
    run: ({ db }, p: Row) => {
      const next: Record<string, string> = {};
      if ('storeName' in p) next.storeName = needStr(p.storeName, 'Store name');
      if ('storeAddress' in p) next.storeAddress = String(p.storeAddress ?? '').slice(0, 200);
      if ('storePhone' in p) next.storePhone = String(p.storePhone ?? '').slice(0, 40);
      if ('currency' in p) next.currency = needStr(p.currency, 'Currency symbol', 6);
      if ('taxRate' in p) { const t = num(p.taxRate, 'Tax rate', { min: 0 }); if (t > 100) fail('Tax rate must be at most 100'); next.taxRate = String(t); }
      if ('loyaltyPerUnit' in p) next.loyaltyPerUnit = String(num(p.loyaltyPerUnit, 'Loyalty spend per point', { min: 1 }));
      if ('receiptFooter' in p) next.receiptFooter = String(p.receiptFooter ?? '').slice(0, 200);
      const st = db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');
      db.transaction(() => { for (const [k, v] of Object.entries(next)) st.run(k, v); })();
      return getSettings(db);
    }
  },

  // ---- categories ----
  'categories.list': {
    run: ({ db }) => db.prepare(`SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id=c.id AND p.active=1) AS product_count FROM categories c ORDER BY sort, id`).all()
  },
  'categories.save': {
    roles: MANAGE,
    run: ({ db }, c: Row) => {
      const name = needStr(c.name, 'Category name', 40);
      const icon = String(c.icon || 'box');
      try {
        if (c.id) { db.prepare('UPDATE categories SET name=?, icon=? WHERE id=?').run(name, icon, c.id); return db.prepare('SELECT * FROM categories WHERE id=?').get(c.id); }
        const sort = (db.prepare('SELECT COALESCE(MAX(sort),0)+1 s FROM categories').get() as { s: number }).s;
        const i = db.prepare('INSERT INTO categories(name,icon,sort) VALUES(?,?,?)').run(name, icon, sort);
        return db.prepare('SELECT * FROM categories WHERE id=?').get(i.lastInsertRowid);
      } catch (e) { if (/UNIQUE/.test(String(e))) fail('A category with this name already exists'); throw e; }
    }
  },
  'categories.remove': { roles: MANAGE, run: ({ db }, id: number) => { db.prepare('DELETE FROM categories WHERE id=?').run(id); return true; } },

  // ---- products ----
  // query: ListQuery with filters { category_id?, stock?: 'low'|'out'|'ok', active?: 0|1 }
  'products.list': {
    run: ({ db }, q: ListQuery = {}) => {
      const where: string[] = []; const args: unknown[] = []; const f = q.filters ?? {};
      if (f.active === undefined || f.active === '') where.push('p.active=1'); else { where.push('p.active=?'); args.push(Number(f.active)); }
      if (f.category_id) { where.push('p.category_id=?'); args.push(Number(f.category_id)); }
      if (f.stock === 'low') where.push('p.stock <= p.min_stock AND p.stock > 0');
      if (f.stock === 'out') where.push('p.stock = 0');
      if (f.stock === 'ok') where.push('p.stock > p.min_stock');
      if (q.search?.trim()) { where.push(`(p.name LIKE ? ESCAPE '\\' OR p.sku LIKE ? ESCAPE '\\' OR p.barcode LIKE ? ESCAPE '\\')`); const l = likeArg(q.search); args.push(l, l, l); }
      return paged(db, PRODUCT_SELECT, where, args, q, { id: 'p.id', name: 'p.name COLLATE NOCASE', sku: 'p.sku', price: 'p.price', cost: 'p.cost', stock: 'p.stock', category: 'c.name' }, 'name');
    }
  },
  'products.byBarcode': {
    run: ({ db }, code: string) => {
      const c = String(code ?? '').trim();
      if (!c) return null;
      return db.prepare(`${PRODUCT_SELECT} WHERE p.active=1 AND (p.barcode=? OR p.sku=?)`).get(c, c) ?? null;
    }
  },
  'products.get': { run: ({ db }, id: number) => db.prepare(`${PRODUCT_SELECT} WHERE p.id=?`).get(id) ?? null },
  'products.save': {
    roles: MANAGE,
    run: ({ db, user }, p: Row) => {
      const name = needStr(p.name, 'Product name'); const sku = needStr(p.sku, 'SKU', 40);
      const barcode = String(p.barcode ?? '').trim() || null;
      const price = r2(num(p.price, 'Price', { min: 0 })); const cost = r2(num(p.cost ?? 0, 'Cost', { min: 0 }));
      const stock = num(p.stock ?? 0, 'Stock', { min: 0, int: true }); const min = num(p.min_stock ?? 5, 'Minimum stock', { min: 0, int: true });
      const cat = p.category_id ? Number(p.category_id) : null; const t = nowIso();
      if (p.image && String(p.image).length > 1_500_000) fail('Image is too large (max about 1 MB)');
      try {
        if (p.id) {
          const old = db.prepare('SELECT stock FROM products WHERE id=?').get(p.id) as { stock: number } | undefined;
          if (!old) fail('Product not found');
          db.transaction(() => {
            db.prepare(`UPDATE products SET sku=?,barcode=?,name=?,category_id=?,price=?,cost=?,stock=?,min_stock=?,image=?,emoji=?,active=?,updated_at=? WHERE id=?`)
              .run(sku, barcode, name, cat, price, cost, stock, min, p.image || null, p.emoji || null, p.active === 0 || p.active === false ? 0 : 1, t, p.id);
            if (stock !== old!.stock) addMovement(db, p.id, stock - old!.stock, 'Manual edit', null, user.id);
          })();
          return db.prepare(`${PRODUCT_SELECT} WHERE p.id=?`).get(p.id);
        }
        let id = 0;
        db.transaction(() => {
          id = Number(db.prepare(`INSERT INTO products(sku,barcode,name,category_id,price,cost,stock,min_stock,image,emoji,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`)
            .run(sku, barcode, name, cat, price, cost, stock, min, p.image || null, p.emoji || null, t, t).lastInsertRowid);
          if (stock) addMovement(db, id, stock, 'Opening stock', null, user.id);
        })();
        return db.prepare(`${PRODUCT_SELECT} WHERE p.id=?`).get(id);
      } catch (e) {
        const m = String(e);
        if (/UNIQUE constraint failed: products\.sku/.test(m)) fail('This SKU is already used by another product');
        if (/UNIQUE constraint failed: products\.barcode/.test(m)) fail('This barcode is already used by another product');
        throw e;
      }
    }
  },
  'products.remove': {
    roles: MANAGE,
    run: ({ db }, id: number) => {
      const used = (db.prepare('SELECT COUNT(*) c FROM sale_items WHERE product_id=?').get(id) as { c: number }).c;
      if (used) { db.prepare('UPDATE products SET active=0 WHERE id=?').run(id); return { archived: true }; }
      db.prepare('DELETE FROM products WHERE id=?').run(id);
      return { deleted: true };
    }
  },
  'products.import': {
    roles: MANAGE,
    run: (c, rows: Row[]) => {
      if (!Array.isArray(rows)) fail('Nothing to import');
      const cats = new Map((c.db.prepare('SELECT id,name FROM categories').all() as Row[]).map((x) => [String(x.name).toLowerCase(), x.id]));
      let n = 0;
      c.db.transaction(() => {
        rows.forEach((r, i) => {
          try {
            let category_id = null;
            const cn = String(r.category ?? '').trim();
            if (cn) {
              if (!cats.has(cn.toLowerCase())) { const id = Number(c.db.prepare('INSERT INTO categories(name,sort) VALUES(?,99)').run(cn).lastInsertRowid); cats.set(cn.toLowerCase(), id); }
              category_id = cats.get(cn.toLowerCase());
            }
            (services['products.save'].run as any)(c, { sku: r.sku, barcode: r.barcode, name: r.name, price: r.price, cost: r.cost ?? 0, stock: r.stock ?? 0, min_stock: r.min_stock ?? 5, category_id });
            n++;
          } catch (e) { throw new Error(`Row ${i + 1}: ${e instanceof Error ? e.message : e}`); }
        });
      })();
      return { imported: n };
    }
  },

  // ---- inventory ----
  'inventory.adjust': {
    roles: MANAGE,
    run: ({ db, user }, a: Row) => {
      const d = num(a.delta, 'Quantity', { int: true });
      if (d === 0) fail('Quantity change cannot be zero');
      const why = needStr(a.reason || 'Adjustment', 'Reason', 80);
      const p = db.prepare('SELECT stock FROM products WHERE id=?').get(a.productId) as { stock: number } | undefined;
      if (!p) fail('Product not found');
      if (p!.stock + d < 0) fail(`Stock cannot go below zero (current: ${p!.stock})`);
      db.transaction(() => { db.prepare('UPDATE products SET stock=stock+?, updated_at=? WHERE id=?').run(d, nowIso(), a.productId); addMovement(db, a.productId, d, why, null, user.id); })();
      return db.prepare(`${PRODUCT_SELECT} WHERE p.id=?`).get(a.productId);
    }
  },
  'inventory.movements': {
    run: ({ db }, q: ListQuery = {}) => {
      const where: string[] = []; const args: unknown[] = [];
      if (q.filters?.product_id) { where.push('m.product_id=?'); args.push(Number(q.filters.product_id)); }
      if (q.search?.trim()) { where.push(`(p.name LIKE ? ESCAPE '\\' OR m.reason LIKE ? ESCAPE '\\' OR m.ref LIKE ? ESCAPE '\\')`); const l = likeArg(q.search); args.push(l, l, l); }
      return paged(db, `SELECT m.*, p.name AS product, p.sku, u.name AS user FROM stock_movements m JOIN products p ON p.id=m.product_id LEFT JOIN users u ON u.id=m.user_id`,
        where, args, q, { id: 'm.id', created_at: 'm.created_at', product: 'p.name', delta: 'm.delta' }, 'id');
    }
  },
  'inventory.summary': {
    run: ({ db }) => db.prepare(`SELECT COUNT(*) products, COALESCE(SUM(stock),0) units, COALESCE(SUM(stock*cost),0) cost_value, COALESCE(SUM(stock*price),0) retail_value,
      COALESCE(SUM(stock<=min_stock AND stock>0),0) low, COALESCE(SUM(stock=0),0) out FROM products WHERE active=1`).get()
  },

  // ---- customers ----
  'customers.list': {
    run: ({ db }, q: ListQuery = {}) => {
      const where: string[] = []; const args: unknown[] = [];
      if (q.search?.trim()) { where.push(`(c.name LIKE ? ESCAPE '\\' OR c.phone LIKE ? ESCAPE '\\' OR c.email LIKE ? ESCAPE '\\')`); const l = likeArg(q.search); args.push(l, l, l); }
      return paged(db, `SELECT c.*, (SELECT COUNT(*) FROM sales s WHERE s.customer_id=c.id) AS orders,
        (SELECT COALESCE(SUM(total-refunded),0) FROM sales s WHERE s.customer_id=c.id) AS spent FROM customers c`,
      where, args, q, { id: 'c.id', name: 'c.name COLLATE NOCASE', points: 'c.points', orders: 'orders', spent: 'spent', created_at: 'c.created_at' }, 'name');
    }
  },
  'customers.search': {
    run: ({ db }, q: string) => {
      const l = likeArg(q ?? '');
      return db.prepare(`SELECT * FROM customers WHERE name LIKE ? ESCAPE '\\' OR phone LIKE ? ESCAPE '\\' ORDER BY name COLLATE NOCASE LIMIT 20`).all(l, l);
    }
  },
  'customers.get': {
    run: ({ db }, id: number) => {
      const c = db.prepare('SELECT * FROM customers WHERE id=?').get(id) as Row | undefined;
      if (!c) return null;
      c.sales = db.prepare('SELECT id,number,created_at,total,payment_method,status FROM sales WHERE customer_id=? ORDER BY id DESC LIMIT 50').all(id);
      return c;
    }
  },
  'customers.save': {
    run: ({ db }, c: Row) => {
      const name = needStr(c.name, 'Customer name', 80);
      const phone = String(c.phone ?? '').trim(); const email = String(c.email ?? '').trim();
      if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail('Email address is not valid');
      if (phone && !/^[+\d][\d\s\-()]{5,19}$/.test(phone)) fail('Phone number is not valid');
      const disc = num(c.discount_pct || 0, 'Discount', { min: 0 });
      if (disc > 100) fail('Discount cannot exceed 100%');
      if (c.id) { db.prepare('UPDATE customers SET name=?,phone=?,email=?,notes=?,discount_pct=? WHERE id=?').run(name, phone, email, c.notes ?? '', disc, c.id); return db.prepare('SELECT * FROM customers WHERE id=?').get(c.id); }
      const i = db.prepare('INSERT INTO customers(name,phone,email,notes,discount_pct,created_at) VALUES(?,?,?,?,?,?)').run(name, phone, email, c.notes ?? '', disc, nowIso());
      return db.prepare('SELECT * FROM customers WHERE id=?').get(i.lastInsertRowid);
    }
  },
  'customers.remove': {
    roles: MANAGE,
    run: ({ db }, id: number) => { db.transaction(() => { db.prepare('UPDATE sales SET customer_id=NULL WHERE customer_id=?').run(id); db.prepare('DELETE FROM customers WHERE id=?').run(id); })(); return true; }
  },

  // ---- sales ----
  // input: { items:[{productId, qty}], customerId?, discount?, discountType?: 'amount'|'percent', paymentMethod, paid? }
  'sales.create': {
    run: ({ db, user }, inp: Row) => {
      const st = getSettings(db);
      if (!Array.isArray(inp.items) || !inp.items.length) fail('The cart is empty');
      if (!['cash', 'card', 'wallet'].includes(inp.paymentMethod)) fail('Choose a payment method');
      let id = 0;
      db.transaction(() => {
        const merged = new Map<number, number>();
        for (const it of inp.items) merged.set(Number(it.productId), (merged.get(Number(it.productId)) ?? 0) + num(it.qty, 'Quantity', { min: 1, int: true }));
        const lines: { p: Row; qty: number }[] = []; let subtotal = 0;
        for (const [pid, qty] of merged) {
          const p = db.prepare('SELECT * FROM products WHERE id=? AND active=1').get(pid) as Row | undefined;
          if (!p) fail('A product in the cart no longer exists');
          if (p!.stock < qty) fail(`Not enough stock for "${p!.name}" (available: ${p!.stock})`);
          lines.push({ p: p!, qty }); subtotal += p!.price * qty;
        }
        subtotal = r2(subtotal);
        const dv = Number(inp.discount ?? 0);
        if (!Number.isFinite(dv) || dv < 0) fail('Discount is not valid');
        const discount = inp.discountType === 'percent' ? r2(subtotal * Math.min(dv, 100) / 100) : r2(dv);
        if (discount > subtotal) fail('Discount cannot be more than the subtotal');
        const taxable = r2(subtotal - discount); const tax = r2(taxable * st.taxRate / 100); const total = r2(taxable + tax);
        let paid = inp.paid === undefined || inp.paid === null || inp.paid === '' ? total : r2(num(inp.paid, 'Amount received', { min: 0 }));
        if (inp.paymentMethod !== 'cash') paid = total;
        if (paid + 1e-9 < total) fail('Amount received is less than the total');
        const number = st.nextSaleNumber;
        id = Number(db.prepare(`INSERT INTO sales(number,created_at,user_id,customer_id,subtotal,discount,tax_rate,tax,total,payment_method,paid,change_due,store) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`)
          .run(number, nowIso(), user.id, inp.customerId || null, subtotal, discount, st.taxRate, tax, total, inp.paymentMethod, paid, r2(paid - total), st.storeName).lastInsertRowid);
        for (const { p, qty } of lines) {
          db.prepare('INSERT INTO sale_items(sale_id,product_id,name,sku,price,cost,qty) VALUES(?,?,?,?,?,?,?)').run(id, p.id, p.name, p.sku, p.price, p.cost, qty);
          db.prepare('UPDATE products SET stock=stock-? WHERE id=?').run(qty, p.id);
          addMovement(db, p.id, -qty, 'Sale', '#' + number, user.id);
        }
        db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run('nextSaleNumber', String(number + 1));
        if (inp.customerId) db.prepare('UPDATE customers SET points = points + ? WHERE id=?').run(Math.floor(total / st.loyaltyPerUnit), inp.customerId);
      })();
      return saleFull(db, id);
    }
  },
  'sales.get': { run: ({ db }, id: number) => saleFull(db, id) },
  'sales.byNumber': {
    run: ({ db }, n: number) => { const r = db.prepare('SELECT id FROM sales WHERE number=?').get(Number(n)) as { id: number } | undefined; return r ? saleFull(db, r.id) : null; }
  },
  // query filters: { method, status, from, to } (ISO)
  'sales.list': {
    run: ({ db }, q: ListQuery = {}) => {
      const where: string[] = []; const args: unknown[] = []; const f = q.filters ?? {};
      if (f.from) { where.push('s.created_at >= ?'); args.push(String(f.from)); }
      if (f.to) { where.push('s.created_at < ?'); args.push(String(f.to)); }
      if (f.method) { where.push('s.payment_method=?'); args.push(String(f.method)); }
      if (f.status) { where.push('s.status=?'); args.push(String(f.status)); }
      if (q.search?.trim()) {
        where.push(`(CAST(s.number AS TEXT) LIKE ? OR c.name LIKE ? ESCAPE '\\' OR u.name LIKE ? ESCAPE '\\')`);
        args.push(likeArg(String(q.search).replace('#', '')), likeArg(q.search), likeArg(q.search));
      }
      return paged(db, `SELECT s.*, u.name AS cashier, c.name AS customer, (SELECT COALESCE(SUM(qty),0) FROM sale_items i WHERE i.sale_id=s.id) AS items_count
        FROM sales s LEFT JOIN users u ON u.id=s.user_id LEFT JOIN customers c ON c.id=s.customer_id`, where, args, q,
      { id: 's.id', number: 's.number', created_at: 's.created_at', total: 's.total', payment_method: 's.payment_method', status: 's.status', cashier: 'u.name', customer: 'c.name' }, 'id');
    }
  },
  // input: { saleId, items:[{saleItemId, qty}], note }
  'sales.refund': {
    roles: MANAGE,
    run: ({ db, user }, inp: Row) => {
      const sale = db.prepare('SELECT * FROM sales WHERE id=?').get(inp.saleId) as Row | undefined;
      if (!sale) fail('Sale not found');
      if (!Array.isArray(inp.items) || !inp.items.some((i: Row) => Number(i.qty) > 0)) fail('Select at least one item to return');
      db.transaction(() => {
        let amount = 0; const rows: [Row, number][] = [];
        for (const it of inp.items as Row[]) {
          const q = Number(it.qty);
          if (!q) continue;
          const si = db.prepare('SELECT * FROM sale_items WHERE id=? AND sale_id=?').get(it.saleItemId, sale!.id) as Row | undefined;
          if (!si) fail('Item does not belong to this sale');
          if (!Number.isInteger(q) || q < 1 || q > si!.qty - si!.returned_qty) fail(`Cannot return ${q} of "${si!.name}" (returnable: ${si!.qty - si!.returned_qty})`);
          rows.push([si!, q]);
          const net = si!.price * q * (1 - sale!.discount / sale!.subtotal); // proportional share of the discount
          amount += net + net * sale!.tax_rate / 100;
        }
        amount = r2(amount);
        const rid = Number(db.prepare('INSERT INTO returns(sale_id,created_at,user_id,amount,note) VALUES(?,?,?,?,?)').run(sale!.id, nowIso(), user.id, amount, inp.note ?? '').lastInsertRowid);
        for (const [si, q] of rows) {
          db.prepare('INSERT INTO return_items(return_id,sale_item_id,qty) VALUES(?,?,?)').run(rid, si.id, q);
          db.prepare('UPDATE sale_items SET returned_qty=returned_qty+? WHERE id=?').run(q, si.id);
          if (si.product_id) { db.prepare('UPDATE products SET stock=stock+? WHERE id=?').run(q, si.product_id); addMovement(db, si.product_id, q, 'Return', '#' + sale!.number, user.id); }
        }
        const left = (db.prepare('SELECT COALESCE(SUM(qty-returned_qty),0) l FROM sale_items WHERE sale_id=?').get(sale!.id) as { l: number }).l;
        db.prepare('UPDATE sales SET refunded=?, status=? WHERE id=?').run(left === 0 ? sale!.total : Math.min(r2(sale!.refunded + amount), sale!.total), left === 0 ? 'refunded' : 'partial', sale!.id);
      })();
      return saleFull(db, sale!.id);
    }
  },

  // ---- dashboard / reports ----
  'dashboard.summary': {
    run: ({ db }) => {
      const [a, b] = dayRange();
      const today = db.prepare(`SELECT COUNT(*) orders, COALESCE(SUM(total-refunded),0) revenue FROM sales WHERE created_at>=? AND created_at<?`).get(a, b) as Row;
      const items = (db.prepare(`SELECT COALESCE(SUM(i.qty-i.returned_qty),0) n FROM sale_items i JOIN sales s ON s.id=i.sale_id WHERE s.created_at>=? AND s.created_at<?`).get(a, b) as { n: number }).n;
      const week: Row[] = [];
      for (let d = 6; d >= 0; d--) {
        const day = new Date(); day.setDate(day.getDate() - d);
        const [x, y] = dayRange(day);
        week.push({ date: x, revenue: (db.prepare('SELECT COALESCE(SUM(total-refunded),0) r FROM sales WHERE created_at>=? AND created_at<?').get(x, y) as { r: number }).r });
      }
      return {
        today: { ...today, items, avg: today.orders ? r2(today.revenue / today.orders) : 0 },
        recent: db.prepare(`SELECT s.id,s.number,s.created_at,s.total,s.payment_method,s.status,(SELECT COALESCE(SUM(qty),0) FROM sale_items i WHERE i.sale_id=s.id) AS items_count FROM sales s ORDER BY s.id DESC LIMIT 5`).all(),
        top: db.prepare(`SELECT i.product_id, i.name, SUM(i.qty-i.returned_qty) sold, p.image, p.emoji FROM sale_items i LEFT JOIN products p ON p.id=i.product_id GROUP BY i.name ORDER BY sold DESC LIMIT 5`).all(),
        lowStock: db.prepare(`SELECT id,name,sku,stock,min_stock FROM products WHERE active=1 AND stock<=min_stock ORDER BY stock, name LIMIT 20`).all(),
        week
      };
    }
  },
  // { from, to } ISO (from inclusive, to exclusive). Defaults to the last 30 days.
  'reports.get': {
    roles: MANAGE,
    run: ({ db }, q: Row = {}) => {
      const a = String(q.from || dayRange(new Date(Date.now() - 29 * 864e5))[0]); const b = String(q.to || dayRange()[1]);
      const one = (sql: string) => db.prepare(sql).get(a, b) as Row;
      const all = (sql: string) => db.prepare(sql).all(a, b) as Row[];
      const totals = one(`SELECT COUNT(*) orders, COALESCE(SUM(subtotal),0) gross, COALESCE(SUM(discount),0) discounts, COALESCE(SUM(tax),0) tax, COALESCE(SUM(total),0) total, COALESCE(SUM(refunded),0) refunds FROM sales WHERE created_at>=? AND created_at<?`);
      const cogs = one(`SELECT COALESCE(SUM(i.cost*(i.qty-i.returned_qty)),0) c, COALESCE(SUM(i.qty-i.returned_qty),0) units FROM sale_items i JOIN sales s ON s.id=i.sale_id WHERE s.created_at>=? AND s.created_at<?`);
      const net = r2(totals.total - totals.refunds - totals.tax);
      return {
        from: a, to: b,
        totals: { ...totals, netRevenue: net, cogs: r2(cogs.c), profit: r2(net - cogs.c), units: cogs.units, avgOrder: totals.orders ? r2((totals.total - totals.refunds) / totals.orders) : 0 },
        daily: all(`SELECT date(created_at,'localtime') day, COUNT(*) orders, SUM(total-refunded) revenue FROM sales WHERE created_at>=? AND created_at<? GROUP BY day ORDER BY day`),
        byMethod: all(`SELECT payment_method method, COUNT(*) orders, SUM(total-refunded) total FROM sales WHERE created_at>=? AND created_at<? GROUP BY payment_method ORDER BY total DESC`),
        byCategory: all(`SELECT COALESCE(c.name,'Uncategorized') category, SUM(i.qty-i.returned_qty) units, SUM((i.qty-i.returned_qty)*i.price) revenue
          FROM sale_items i JOIN sales s ON s.id=i.sale_id LEFT JOIN products p ON p.id=i.product_id LEFT JOIN categories c ON c.id=p.category_id
          WHERE s.created_at>=? AND s.created_at<? GROUP BY category ORDER BY revenue DESC`),
        topProducts: all(`SELECT i.name, SUM(i.qty-i.returned_qty) units, SUM((i.qty-i.returned_qty)*i.price) revenue FROM sale_items i JOIN sales s ON s.id=i.sale_id
          WHERE s.created_at>=? AND s.created_at<? GROUP BY i.name ORDER BY units DESC LIMIT 10`),
        byCashier: all(`SELECT COALESCE(u.name,'-') cashier, COUNT(*) orders, SUM(s.total-s.refunded) total FROM sales s LEFT JOIN users u ON u.id=s.user_id WHERE s.created_at>=? AND s.created_at<? GROUP BY s.user_id ORDER BY total DESC`)
      };
    }
  },

  'drawer.open': {
    run: ({ db, user }, a: Row = {}) => {
      db.prepare('INSERT INTO drawer_events(kind,user_id,note,created_at) VALUES(?,?,?,?)').run('open', user.id, String(a?.note ?? 'Manual open').slice(0, 100), nowIso());
      return { ok: true, at: nowIso() };
    }
  },

  /** Admin: wipe demo/transactional data so the shop can start with real data. Keeps users and settings. */
  'maintenance.clearData': {
    roles: ['admin'],
    run: ({ db }, a: Row) => {
      const which = a?.scope === 'all' ? 'all' : 'transactions';
      db.transaction(() => {
        for (const t of ['return_items', 'returns', 'sale_items', 'sales', 'stock_movements', 'drawer_events']) db.exec(`DELETE FROM ${t}`);
        db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run('nextSaleNumber', '1');
        db.exec('UPDATE customers SET points=0');
        if (which === 'all') { db.exec('DELETE FROM products'); db.exec('DELETE FROM customers'); db.exec('DELETE FROM categories'); }
      })();
      return true;
    }
  },

  'export.rows': {
    run: ({ db }, kind: string) => {
      if (kind === 'sales') return db.prepare(`SELECT s.number,s.created_at,u.name cashier,c.name customer,s.subtotal,s.discount,s.tax,s.total,s.payment_method,s.status FROM sales s LEFT JOIN users u ON u.id=s.user_id LEFT JOIN customers c ON c.id=s.customer_id ORDER BY s.id DESC`).all();
      if (kind === 'products') return db.prepare(`SELECT p.sku,p.barcode,p.name,c.name category,p.price,p.cost,p.stock,p.min_stock FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE p.active=1 ORDER BY p.name`).all();
      if (kind === 'customers') return db.prepare('SELECT name,phone,email,points,discount_pct FROM customers ORDER BY name').all();
      return fail('Unknown export');
    }
  }
};

export function callService(db: Database.Database, user: SessionUser, name: string, arg: unknown): unknown {
  const s = services[name];
  if (!s) throw new Error('Unknown action');
  if (s.roles && !s.roles.includes(user.role)) throw new Error('Not allowed');
  return s.run({ db, user }, arg);
}
