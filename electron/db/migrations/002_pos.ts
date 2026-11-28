import type { Migration } from '../migrations';

export const m002: Migration = {
  id: 2,
  name: 'pos schema: catalog, customers, sales, returns, stock',
  up(db) {
    db.exec(`
      CREATE TABLE categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE COLLATE NOCASE,
        icon TEXT NOT NULL DEFAULT 'box', sort INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE products (
        id INTEGER PRIMARY KEY AUTOINCREMENT, sku TEXT NOT NULL UNIQUE COLLATE NOCASE, barcode TEXT UNIQUE,
        name TEXT NOT NULL, category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
        price REAL NOT NULL CHECK (price >= 0), cost REAL NOT NULL DEFAULT 0 CHECK (cost >= 0),
        stock INTEGER NOT NULL DEFAULT 0, min_stock INTEGER NOT NULL DEFAULT 5,
        image TEXT, emoji TEXT, active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL
      );
      CREATE INDEX idx_products_cat ON products(category_id);
      CREATE INDEX idx_products_name ON products(name);
      CREATE TABLE customers (
        id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, phone TEXT, email TEXT, notes TEXT,
        points INTEGER NOT NULL DEFAULT 0, discount_pct REAL NOT NULL DEFAULT 0, created_at TEXT NOT NULL
      );
      CREATE TABLE sales (
        id INTEGER PRIMARY KEY AUTOINCREMENT, number INTEGER NOT NULL UNIQUE, created_at TEXT NOT NULL,
        user_id INTEGER REFERENCES users(id), customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
        subtotal REAL NOT NULL, discount REAL NOT NULL DEFAULT 0, tax_rate REAL NOT NULL DEFAULT 0, tax REAL NOT NULL DEFAULT 0,
        total REAL NOT NULL, payment_method TEXT NOT NULL CHECK (payment_method IN ('cash','card','wallet')),
        paid REAL NOT NULL DEFAULT 0, change_due REAL NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed','partial','refunded')),
        refunded REAL NOT NULL DEFAULT 0, store TEXT
      );
      CREATE INDEX idx_sales_created ON sales(created_at);
      CREATE TABLE sale_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT, sale_id INTEGER NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
        product_id INTEGER REFERENCES products(id) ON DELETE SET NULL, name TEXT NOT NULL, sku TEXT,
        price REAL NOT NULL, cost REAL NOT NULL DEFAULT 0, qty INTEGER NOT NULL CHECK (qty > 0), returned_qty INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX idx_items_sale ON sale_items(sale_id);
      CREATE TABLE returns (
        id INTEGER PRIMARY KEY AUTOINCREMENT, sale_id INTEGER NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
        created_at TEXT NOT NULL, user_id INTEGER REFERENCES users(id), amount REAL NOT NULL, note TEXT
      );
      CREATE TABLE return_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT, return_id INTEGER NOT NULL REFERENCES returns(id) ON DELETE CASCADE,
        sale_item_id INTEGER NOT NULL REFERENCES sale_items(id) ON DELETE CASCADE, qty INTEGER NOT NULL
      );
      CREATE TABLE stock_movements (
        id INTEGER PRIMARY KEY AUTOINCREMENT, product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
        delta INTEGER NOT NULL, reason TEXT NOT NULL, ref TEXT, user_id INTEGER, created_at TEXT NOT NULL, balance INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX idx_mov_prod ON stock_movements(product_id, created_at);
      CREATE TABLE drawer_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, user_id INTEGER, note TEXT, created_at TEXT NOT NULL
      );
    `);
  }
};
