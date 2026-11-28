# MallPOS

Offline desktop retail point of sale for Windows. Electron + React + Vite + TypeScript + SQLite (better-sqlite3). No server and no internet needed: all data lives in a local SQLite file.

Built on [desktop-app-template](https://github.com/instinctai-dev/desktop-app-template).

## Download

Get the Windows installer (`MallPOS-Setup-<version>.exe`) from the [latest release](https://github.com/instinctai-dev/mallpos-desktop/releases/latest).
The installer is unsigned, so Windows SmartScreen may ask you to confirm ("More info", then "Run anyway").

Demo logins: `admin / admin123` (you must change this password on first login), `ahmed / ahmed123` (cashier), `nour / nour123` (cashier).
The app starts with demo products, customers and 30 days of sales. Admin can wipe them in Settings, then enter real data.

## Features

- **Home**: product catalog by category, live cart ("Current Sale"), quick actions (scan barcode, add customer, return item, open drawer), recent sales, top sellers
- **POS**: full-screen selling with barcode or text search, discounts, tax, three payment methods (cash with change, card, mobile wallet), receipt printing and preview (80mm)
- **Sales**: history with filters, receipt lookup, reprint, returns/refunds that restore stock
- **Products**: create, edit, delete or archive, categories, image upload or emoji icon, SKU and barcode uniqueness checks, CSV/JSON import, export
- **Inventory**: stock levels, low and out-of-stock filters, stock adjustments with a movement history
- **Customers**: profiles, discounts, loyalty points, purchase history
- **Reports**: revenue, profit, tax, refunds, daily revenue chart, payment split, top products, date ranges
- **Settings**: store name, address, currency, tax rate, loyalty rules, receipt footer, language (English / Arabic with RTL), dark/light theme, backup and restore, clear demo data
- Roles (admin / manager / cashier), user management, export to PDF / Excel / CSV / JSON

## Screenshots

Rendered from the running app (Electron under a virtual display), not mockups.

| | |
|---|---|
| ![Login](docs/screenshots/00-login.png) | ![Home](docs/screenshots/01-home.png) |
| ![POS](docs/screenshots/02-pos.png) | ![Sales](docs/screenshots/03-sales.png) |
| ![Products](docs/screenshots/04-products.png) | ![Inventory](docs/screenshots/05-inventory.png) |
| ![Customers](docs/screenshots/06-customers.png) | ![Reports](docs/screenshots/07-reports.png) |
| ![Settings](docs/screenshots/08-settings.png) | ![POS cart](docs/screenshots/09-pos-cart.png) |

## Build from source

```
npm install          # also rebuilds better-sqlite3 for Electron
npm run dev          # run in development
npm run typecheck && npm run lint
npm run build        # compile renderer + main
npm run dist         # build the Windows installer into release/ (run on Windows)
```

Unit tests (`npm test`) run on plain Node, so first run `npm rebuild better-sqlite3`; afterwards run `npx electron-builder install-app-deps` before starting Electron again.

To publish a release, push a tag: `git tag v1.0.0 && git push origin v1.0.0`. The GitHub Actions workflow builds the installer on Windows and attaches it to the release.

Regenerate the screenshots: `npm run build && xvfb-run -a npx electron --no-sandbox scripts/screenshots.cjs` (Linux).

## Data

SQLite file `app.db` (check Settings > Backup) under the app's user data folder. Use Settings > Backup & restore for copies.
