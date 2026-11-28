Create src/pages/Customers.tsx (default export `Customers`).
Screen: "Customers" with page-head (title, ExportButton, "+ New customer" button).
DataTable fetching `posList<Customer>('customers.list')` with columns: name (sortable), phone, email, points (sortable, Badge primary), discount_pct (show "5%" or "-"), orders (sortable), spent (sortable, money), created (fmtDateTime? use date only).
Row actions: "View" (opens a modal with the customer details and their last purchases from `pos('customers.get', id)`: number, date, total, status Badge), Edit (modal form: name*, phone, email, discount % 0-100, notes textarea) and Delete (admin/manager only via hasRole('admin','manager'), confirm() first, `pos('customers.remove', id)`).
Create/update with `pos('customers.save', {id?, name, phone, email, discount_pct, notes})`. Inline validation error text for the name field when empty; server errors shown in the modal under the form.
ExportButton: getData returns {title, columns:[{key,label}], rows} using `pos<Record<string,unknown>[]>('export.rows','customers')`.
Trigger table reload via the `reloadKey` prop after save/delete.
