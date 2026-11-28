import type Database from 'better-sqlite3';
import { hashPassword } from './auth';
import { r2 } from './pos';

export const DEFAULT_SETTINGS: Record<string, string> = {
  storeName: 'Store 03 - Fashion', storeAddress: '12 Mall Avenue, Cairo', storePhone: '+20 100 000 0000',
  currency: '$', taxRate: '14', receiptFooter: 'Thank you for shopping with us!', loyaltyPerUnit: '10', nextSaleNumber: '10001'
};

const CATS: [string, string][] = [
  ['Fashion', 'shirt'], ['Shoes', 'shoe'], ['Bags', 'bag'], ['Accessories', 'hat'],
  ['Electronics', 'phone'], ['Home & Living', 'home'], ['Beauty', 'lotus'], ['Sports', 'ball']
];
// name, category, price, cost, stock, min stock, emoji
const PRODUCTS: [string, string, number, number, number, number, string][] = [
  ["Men's T-Shirt", 'Fashion', 19.99, 8, 120, 20, '👕'], ['Jeans', 'Fashion', 34.99, 15, 80, 15, '👖'],
  ['Jacket', 'Fashion', 79.99, 38, 35, 8, '🧥'], ["Women's Dress", 'Fashion', 54.99, 24, 40, 8, '👗'],
  ['Hoodie', 'Fashion', 44.99, 20, 4, 10, '🧶'],
  ['Sneakers', 'Shoes', 69.99, 30, 60, 10, '👟'], ['Sports Shoes', 'Shoes', 59.99, 27, 45, 10, '👟'],
  ['Leather Boots', 'Shoes', 89.99, 42, 18, 6, '🥾'], ['Sandals', 'Shoes', 24.99, 9, 3, 8, '🩴'],
  ["Women's Handbag", 'Bags', 49.99, 22, 25, 5, '👜'], ['Backpack', 'Bags', 45.99, 20, 30, 6, '🎒'],
  ['Travel Suitcase', 'Bags', 109.99, 55, 12, 4, '🧳'],
  ['Sunglasses', 'Accessories', 24.99, 8, 90, 15, '🕶️'], ['Cap', 'Accessories', 14.99, 5, 70, 12, '🧢'],
  ['Leather Belt', 'Accessories', 22.99, 9, 50, 10, '🪢'], ['Wrist Watch', 'Accessories', 99.99, 48, 14, 5, '⌚'],
  ['Smart Watch', 'Electronics', 129.99, 80, 22, 5, '⌚'], ['Wireless Earbuds', 'Electronics', 39.99, 18, 150, 20, '🎧'],
  ['Phone Charger', 'Electronics', 12.99, 4, 200, 30, '🔌'], ['Bluetooth Speaker', 'Electronics', 59.99, 30, 28, 6, '🔊'],
  ['Table Lamp', 'Home & Living', 29.99, 12, 26, 6, '💡'], ['Cushion Cover', 'Home & Living', 9.99, 3, 100, 20, '🛋️'],
  ['Scented Candle', 'Home & Living', 14.99, 5, 2, 10, '🕯️'],
  ['Perfume', 'Beauty', 59.99, 26, 40, 8, '🧴'], ['Makeup Set', 'Beauty', 44.99, 19, 33, 8, '💄'],
  ['Face Cream', 'Beauty', 18.99, 7, 65, 12, '🧴'],
  ['Yoga Mat', 'Sports', 21.99, 8, 45, 8, '🧘'], ['Football', 'Sports', 27.99, 11, 38, 8, '⚽'],
  ['Water Bottle', 'Sports', 11.99, 4, 120, 20, '🍶'], ['Dumbbell Set', 'Sports', 64.99, 32, 16, 4, '🏋️']
];
const CUSTOMERS: [string, string, string, number, number][] = [
  ['Sara Hassan', '+20 100 123 4567', 'sara@example.com', 120, 5], ['Omar Khaled', '+20 111 222 3344', 'omar@example.com', 45, 0],
  ['Mona Adel', '+20 122 555 7788', 'mona@example.com', 310, 10], ['Youssef Ali', '+20 109 876 5432', '', 15, 0],
  ['Laila Ibrahim', '+20 115 444 9900', 'laila@example.com', 80, 5]
];

/** Idempotent: seeds settings always (INSERT OR IGNORE) and demo data once. */
export function seedDemo(db: Database.Database, withHistory = true): void {
  const t = new Date().toISOString();
  const setS = db.prepare('INSERT OR IGNORE INTO settings(key,value) VALUES(?,?)');
  for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) setS.run(k, v);
  if ((db.prepare('SELECT COUNT(*) c FROM products').get() as { c: number }).c > 0) return;
  db.transaction(() => {
    // demo cashier (the template seeds the admin account)
    if (!db.prepare("SELECT 1 FROM users WHERE username='ahmed'").get()) {
      const { hash, salt } = hashPassword('ahmed123');
      db.prepare("INSERT INTO users (username,name,role,password_hash,salt,must_change_password) VALUES ('ahmed','Ahmed Mohamed','user',?,?,0)").run(hash, salt);
      const h2 = hashPassword('nour123');
      db.prepare("INSERT INTO users (username,name,role,password_hash,salt,must_change_password) VALUES ('nour','Nour Samir','user',?,?,0)").run(h2.hash, h2.salt);
    }
    const insC = db.prepare('INSERT INTO categories(name,icon,sort) VALUES(?,?,?)');
    CATS.forEach(([n, i], idx) => insC.run(n, i, idx));
    const catId = Object.fromEntries((db.prepare('SELECT id,name FROM categories').all() as { id: number; name: string }[]).map((c) => [c.name, c.id]));
    const insP = db.prepare(`INSERT INTO products(sku,barcode,name,category_id,price,cost,stock,min_stock,emoji,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)`);
    const mov = db.prepare('INSERT INTO stock_movements(product_id,delta,reason,ref,created_at,balance) VALUES(?,?,?,?,?,?)');
    PRODUCTS.forEach((p, i) => {
      const barcode = '6221' + String(1000000 + i * 137).padStart(8, '0');
      const info = insP.run('SKU-' + (1001 + i), barcode, p[0], catId[p[1]], p[2], p[3], p[4], p[5], p[6], t, t);
      mov.run(info.lastInsertRowid, p[4], 'Opening stock', null, t, p[4]);
    });
    const insCu = db.prepare('INSERT INTO customers(name,phone,email,points,discount_pct,created_at) VALUES(?,?,?,?,?,?)');
    CUSTOMERS.forEach((c) => insCu.run(c[0], c[1], c[2], c[3], c[4], t));
  })();
  if (withHistory) seedHistory(db);
}

/** ~30 days of deterministic demo sales so the dashboard and reports are populated. */
function seedHistory(db: Database.Database): void {
  let s = 42;
  const rnd = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
  type P = { id: number; name: string; sku: string; price: number; cost: number };
  const prods = db.prepare('SELECT id,name,sku,price,cost FROM products').all() as P[];
  const users = db.prepare("SELECT id FROM users WHERE role='user' ORDER BY id").all() as { id: number }[];
  const custs = db.prepare('SELECT id FROM customers').all() as { id: number }[];
  const insS = db.prepare(`INSERT INTO sales(number,created_at,user_id,customer_id,subtotal,discount,tax_rate,tax,total,payment_method,paid,change_due,store) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const insI = db.prepare('INSERT INTO sale_items(sale_id,product_id,name,sku,price,cost,qty) VALUES(?,?,?,?,?,?,?)');
  const mov = db.prepare('INSERT INTO stock_movements(product_id,delta,reason,ref,created_at,balance) VALUES(?,?,?,?,?,?)');
  const upd = db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?');
  const stockOf = db.prepare('SELECT stock FROM products WHERE id=?');
  const methods = ['cash', 'card', 'card', 'wallet'] as const;
  const taxRate = 14;
  let num = 10000;
  db.transaction(() => {
    const today = new Date();
    for (let d = 29; d >= 0; d--) {
      const n = 4 + Math.floor(rnd() * 6) + (d < 3 ? 3 : 0);
      for (let k = 0; k < n; k++) {
        const when = new Date(today);
        when.setDate(today.getDate() - d);
        when.setHours(9 + Math.floor(rnd() * 12), Math.floor(rnd() * 60), 0, 0);
        if (when > today) when.setTime(today.getTime() - (k + 1) * 600000);
        const picked = new Map<number, [P, number]>();
        const lines = 1 + Math.floor(rnd() * 4);
        for (let i = 0; i < lines; i++) { const p = prods[Math.floor(rnd() * prods.length)]; picked.set(p.id, [p, 1 + Math.floor(rnd() * 2)]); }
        let sub = 0;
        picked.forEach(([p, q]) => { sub += p.price * q; });
        sub = r2(sub);
        const disc = rnd() < 0.15 ? 5 : 0;
        const tax = r2((sub - disc) * taxRate / 100);
        const total = r2(sub - disc + tax);
        const m = methods[Math.floor(rnd() * methods.length)];
        const paid = m === 'cash' ? Math.ceil(total / 10) * 10 : total;
        num++;
        const cust = rnd() < 0.3 ? custs[Math.floor(rnd() * custs.length)].id : null;
        const info = insS.run(num, when.toISOString(), users[Math.floor(rnd() * users.length)].id, cust, sub, disc, taxRate, tax, total, m, paid, r2(paid - total), 'Store 03 - Fashion');
        picked.forEach(([p, q]) => {
          insI.run(info.lastInsertRowid, p.id, p.name, p.sku, p.price, p.cost, q);
          if ((stockOf.get(p.id) as { stock: number }).stock - q >= 0) {
            upd.run(q, p.id);
            mov.run(p.id, -q, 'Sale', '#' + num, when.toISOString(), (stockOf.get(p.id) as { stock: number }).stock);
          }
        });
      }
    }
    db.prepare('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)').run('nextSaleNumber', String(num + 1));
  })();
}
