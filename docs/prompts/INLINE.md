You write ONE file. Do NOT read any other file (no tools for reading); everything you need is below. Write the file with the write tool immediately, then stop. Strict TypeScript, no `any`, no unused variables. Only create the one file named at the end.

=== Imports available (exact) ===
import { useRef, useState } from 'react';
import type { ListQuery, ListResult } from '../../shared/types';
import { useI18n, useStrings } from '../i18n';           // useI18n(): { t(key), locale, lang }; useStrings({ en:{k:'..'}, ar:{k:'..'} }) returns the dict for the current language (ALL page text goes here, both en and ar, defined at module level)
import { useAuth } from '../lib/auth';                     // useAuth().hasRole('admin','manager') -> boolean
import { useStore } from '../lib/store';                   // useStore(): { money(n:number):string, settings, refreshLow():Promise<void> }
import { fmtDateTime } from '../lib/num';                  // fmtDateTime(iso, locale)
import { pos, posList, type Customer, type Product, type Category, type Movement, type InventorySummary, type Report } from '../lib/pos';
   // pos<T>(action, arg): Promise<T> (throws Error with readable message); posList<T>('products.list') returns a DataTable fetch fn
import { Badge, DataTable, ExportButton, Modal, SelectInput, StatCard, TextArea, TextInput, useToast, DonutChart, BarChart, LineChart, type Column } from '../ui';
   // <Badge tone="success|warning|danger|info|primary|neutral">; <StatCard label value icon? tone? />; <TextInput label error? {...input props}/>; <SelectInput label options={[{value,label}]} {...select props}/>; <TextArea label/>
   // <Modal title onClose footer?>children</Modal>; useToast().push(text,'success'|'error'|'info')
   // <DataTable<T> columns={Column<T>[]} fetch={fn(ListQuery)=>Promise<ListResult<T>>} reloadKey={number} filters={{key:value}} rowActions={(row)=>ReactNode} />   Column<T> = { key, header, sortable?, render?:(row)=>ReactNode }
   // <ExportButton getData={() => Promise<{title:string; columns:{key:string;label:string}[]; rows:Record<string,unknown>[]}>} />
   // Charts take data: {label:string; value:number}[]
CSS classes: page-head, toolbar, card, btn (+ primary / danger / sm), input, select, hint, stats, grid-2, row-gap, seg (segmented buttons; child button.active), table. Use logical CSS only (margin-inline-start etc.). Page title: <div className="page-head"><h1>..</h1><div className="toolbar">...buttons</div></div>.

=== Types ===
Customer { id; name; phone: string|null; email: string|null; notes: string|null; points; discount_pct; created_at; orders?; spent? }
Product { id; sku; barcode; name; category_id; category: string|null; price; cost; stock; min_stock; image; emoji: string|null; active }
Category { id; name; icon; sort; product_count? }  Movement { id; product_id; delta; reason; ref; created_at; balance; product; sku; user }
InventorySummary { products; units; cost_value; retail_value; low; out }
Report { from; to; totals:{orders;gross;discounts;tax;total;refunds;netRevenue;cogs;profit;units;avgOrder}; daily:{day;orders;revenue}[]; byMethod:{method:'cash'|'card'|'wallet';orders;total}[]; byCategory:{category;units;revenue}[]; topProducts:{name;units;revenue}[]; byCashier:{cashier;orders;total}[] }
ListResult<T> { rows:T[]; total; page; pageSize }
Actions: customers.list (DataTable query) / customers.get(id)->Customer & {sales:{id;number;created_at;total;payment_method;status}[]} / customers.save({id?,name,phone,email,notes,discount_pct}) / customers.remove(id) / products.list (query, filters {stock:'low'|'out'|'ok', category_id}) / categories.list -> Category[] / inventory.summary -> InventorySummary / inventory.adjust({productId,delta,reason}) / inventory.movements(query with filters {product_id}) -> ListResult<Movement> / reports.get({from,to} ISO strings, to exclusive) -> Report / export.rows('customers'|'products'|'sales') -> Record<string,unknown>[]
Pattern for a CRUD page: state `editing` ({id?, form}) shown in a <Modal>; `reload` number state passed as reloadKey; confirm() before delete; toast on success; show server error text inside the modal.
Write both English and Arabic (Modern Standard Arabic) for every string. Default export the component. Keep under 300 lines.

=== YOUR FILE ===
