import { useRef, useState } from 'react';
import type { ListResult } from '../../shared/types';
import { useI18n, useStrings } from '../i18n';
import { useAuth } from '../lib/auth';
import { useStore } from '../lib/store';
import { fmtDateTime } from '../lib/num';
import {
  pos,
  posList,
  type Category,
  type InventorySummary,
  type Movement,
  type Product,
} from '../lib/pos';
import {
  Badge,
  DataTable,
  ExportButton,
  Modal,
  SelectInput,
  StatCard,
  TextInput,
  useToast,
  type Column,
} from '../ui';

const STRINGS = {
  en: {
    title: 'Inventory',
    products: 'Products',
    units: 'Units in stock',
    costValue: 'Stock value (cost)',
    retailValue: 'Retail value',
    lowStock: 'Low stock',
    outStock: 'Out of stock',
    all: 'All',
    low: 'Low stock',
    out: 'Out of stock',
    inStock: 'In stock',
    category: 'Category',
    allCategories: 'All categories',
    name: 'Name',
    sku: 'SKU',
    stock: 'Stock',
    minStock: 'Min stock',
    costValueCol: 'Cost value',
    status: 'Status',
    statusOut: 'Out',
    statusLow: 'Low',
    statusOk: 'OK',
    adjust: 'Adjust',
    history: 'History',
    adjustTitle: 'Adjust stock',
    product: 'Product',
    currentStock: 'Current stock',
    change: 'Change (+ add / - remove)',
    reason: 'Reason',
    reasonDelivery: 'Delivery received',
    reasonCount: 'Stock count correction',
    reasonDamaged: 'Damaged',
    reasonLost: 'Lost',
    reasonReturn: 'Return to supplier',
    reasonOther: 'Other',
    save: 'Save',
    cancel: 'Cancel',
    close: 'Close',
    adjustSuccess: 'Stock adjusted',
    invalidDelta: 'Enter a non-zero whole number',
    historyTitle: 'Stock history',
    date: 'Date',
    changeCol: 'Change',
    ref: 'Ref',
    balance: 'Balance',
    user: 'User',
    noMovements: 'No movements yet',
    loading: 'Loading…',
    exportTitle: 'Products',
  },
  ar: {
    title: 'المخزون',
    products: 'المنتجات',
    units: 'الوحدات في المخزون',
    costValue: 'قيمة المخزون (التكلفة)',
    retailValue: 'قيمة البيع بالتجزئة',
    lowStock: 'مخزون منخفض',
    outStock: 'نفد من المخزون',
    all: 'الكل',
    low: 'مخزون منخفض',
    out: 'نفد من المخزون',
    inStock: 'متوفر',
    category: 'الفئة',
    allCategories: 'كل الفئات',
    name: 'الاسم',
    sku: 'رمز التخزين',
    stock: 'المخزون',
    minStock: 'الحد الأدنى',
    costValueCol: 'قيمة التكلفة',
    status: 'الحالة',
    statusOut: 'نفد',
    statusLow: 'منخفض',
    statusOk: 'جيد',
    adjust: 'تعديل',
    history: 'السجل',
    adjustTitle: 'تعديل المخزون',
    product: 'المنتج',
    currentStock: 'المخزون الحالي',
    change: 'التغيير (+ إضافة / - إزالة)',
    reason: 'السبب',
    reasonDelivery: 'استلام توريد',
    reasonCount: 'تصحيح جرد المخزون',
    reasonDamaged: 'تالف',
    reasonLost: 'مفقود',
    reasonReturn: 'إرجاع إلى المورد',
    reasonOther: 'أخرى',
    save: 'حفظ',
    cancel: 'إلغاء',
    close: 'إغلاق',
    adjustSuccess: 'تم تعديل المخزون',
    invalidDelta: 'أدخل عددًا صحيحًا غير صفري',
    historyTitle: 'سجل حركة المخزون',
    date: 'التاريخ',
    changeCol: 'التغيير',
    ref: 'المرجع',
    balance: 'الرصيد',
    user: 'المستخدم',
    noMovements: 'لا توجد حركات بعد',
    loading: 'جارٍ التحميل…',
    exportTitle: 'المنتجات',
  },
} as const;

export default function Inventory() {
  const s = useStrings(STRINGS);
  const { locale } = useI18n();
  const { hasRole } = useAuth();
  const { money, refreshLow } = useStore();
  const toast = useToast();
  const canManage = hasRole('admin', 'manager');

  const [summary, setSummary] = useState<InventorySummary | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [stock, setStock] = useState<'' | 'low' | 'out' | 'ok'>('');
  const [categoryId, setCategoryId] = useState('');
  const [reload, setReload] = useState(0);

  const [adjusting, setAdjusting] = useState<Product | null>(null);
  const [delta, setDelta] = useState('');
  const [reason, setReason] = useState('delivery');
  const [adjustError, setAdjustError] = useState('');

  const [historyProduct, setHistoryProduct] = useState<Product | null>(null);
  const [movements, setMovements] = useState<Movement[] | null>(null);

  const fetchProducts = useRef(posList<Product>('products.list')).current;

  const loadSummary = () => {
    void pos<InventorySummary>('inventory.summary')
      .then(setSummary)
      .catch(() => setSummary(null));
  };

  const booted = useRef(false);
  if (!booted.current) {
    booted.current = true;
    loadSummary();
    void pos<Category[]>('categories.list')
      .then(setCategories)
      .catch(() => setCategories([]));
  }

  const openAdjust = (p: Product) => {
    setAdjusting(p);
    setDelta('');
    setReason('delivery');
    setAdjustError('');
  };

  const submitAdjust = async () => {
    if (!adjusting) return;
    const n = Number(delta);
    if (!Number.isInteger(n) || n === 0) {
      setAdjustError(s.invalidDelta);
      return;
    }
    try {
      await pos('inventory.adjust', { productId: adjusting.id, delta: n, reason });
      toast.push(s.adjustSuccess, 'success');
      await refreshLow();
      setAdjusting(null);
      setReload((r) => r + 1);
      loadSummary();
    } catch (err) {
      setAdjustError(err instanceof Error ? err.message : String(err));
    }
  };

  const openHistory = (p: Product) => {
    setHistoryProduct(p);
    setMovements(null);
    void pos<ListResult<Movement>>('inventory.movements', {
      filters: { product_id: p.id },
      pageSize: 50,
      sort: 'id',
      dir: 'desc',
    })
      .then((res) => setMovements(res.rows))
      .catch(() => setMovements([]));
  };

  const columns: Column<Product>[] = [
    {
      key: 'name',
      header: s.name,
      sortable: true,
      render: (p) => (
        <span>
          {p.emoji ? `${p.emoji} ` : ''}
          {p.name}
        </span>
      ),
    },
    { key: 'sku', header: s.sku, render: (p) => p.sku },
    { key: 'category', header: s.category, render: (p) => p.category ?? '—' },
    {
      key: 'stock',
      header: s.stock,
      sortable: true,
      render: (p) => (
        <Badge tone={p.stock === 0 ? 'danger' : p.stock <= p.min_stock ? 'warning' : 'success'}>
          {p.stock}
        </Badge>
      ),
    },
    { key: 'min_stock', header: s.minStock, render: (p) => p.min_stock },
    { key: 'cost_value', header: s.costValueCol, render: (p) => money(p.stock * p.cost) },
    {
      key: 'status',
      header: s.status,
      render: (p) =>
        p.stock === 0 ? s.statusOut : p.stock <= p.min_stock ? s.statusLow : s.statusOk,
    },
  ];

  const filters: Record<string, string> = {};
  if (stock) filters.stock = stock;
  if (categoryId) filters.category_id = categoryId;

  const reasonOptions = [
    { value: 'delivery', label: s.reasonDelivery },
    { value: 'count', label: s.reasonCount },
    { value: 'damaged', label: s.reasonDamaged },
    { value: 'lost', label: s.reasonLost },
    { value: 'return', label: s.reasonReturn },
    { value: 'other', label: s.reasonOther },
  ];

  return (
    <div>
      <div className="page-head">
        <h1>{s.title}</h1>
        <div className="toolbar">
          <ExportButton
            getData={async () => ({
              title: s.exportTitle,
              columns: [
                { key: 'name', label: s.name },
                { key: 'sku', label: s.sku },
                { key: 'category', label: s.category },
                { key: 'stock', label: s.stock },
                { key: 'min_stock', label: s.minStock },
                { key: 'cost', label: s.costValueCol },
              ],
              rows: await pos<Record<string, unknown>[]>('export.rows', 'products'),
            })}
          />
        </div>
      </div>

      <div className="stats">
        <StatCard label={s.products} value={summary ? summary.products : '—'} />
        <StatCard label={s.units} value={summary ? summary.units : '—'} />
        <StatCard label={s.costValue} value={summary ? money(summary.cost_value) : '—'} />
        <StatCard label={s.retailValue} value={summary ? money(summary.retail_value) : '—'} />
        <StatCard
          label={s.lowStock}
          value={summary ? summary.low : '—'}
          tone="warning"
        />
        <StatCard
          label={s.outStock}
          value={summary ? summary.out : '—'}
          tone="danger"
        />
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="seg">
            <button className={stock === '' ? 'active' : ''} onClick={() => setStock('')}>
              {s.all}
            </button>
            <button className={stock === 'low' ? 'active' : ''} onClick={() => setStock('low')}>
              {s.low}
            </button>
            <button className={stock === 'out' ? 'active' : ''} onClick={() => setStock('out')}>
              {s.out}
            </button>
            <button className={stock === 'ok' ? 'active' : ''} onClick={() => setStock('ok')}>
              {s.inStock}
            </button>
          </div>
          <SelectInput
            label={s.category}
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            options={[
              { value: '', label: s.allCategories },
              ...categories.map((c) => ({ value: String(c.id), label: c.name })),
            ]}
          />
        </div>

        <DataTable<Product>
          columns={columns}
          fetch={fetchProducts}
          reloadKey={reload}
          filters={filters}
          rowActions={
            canManage
              ? (p) => (
                  <div className="toolbar">
                    <button className="btn sm" onClick={() => openAdjust(p)}>
                      {s.adjust}
                    </button>
                    <button className="btn sm" onClick={() => openHistory(p)}>
                      {s.history}
                    </button>
                  </div>
                )
              : undefined
          }
        />
      </div>

      {adjusting && (
        <Modal
          title={s.adjustTitle}
          onClose={() => setAdjusting(null)}
          footer={
            <div className="toolbar">
              <button className="btn" onClick={() => setAdjusting(null)}>
                {s.cancel}
              </button>
              <button className="btn primary" onClick={() => void submitAdjust()}>
                {s.save}
              </button>
            </div>
          }
        >
          <div className="row-gap">
            <div>
              <strong>{s.product}:</strong> {adjusting.emoji ? `${adjusting.emoji} ` : ''}
              {adjusting.name}
            </div>
            <div>
              <strong>{s.currentStock}:</strong> {adjusting.stock}
            </div>
            <TextInput
              label={s.change}
              type="number"
              step="1"
              value={delta}
              onChange={(e) => setDelta(e.target.value)}
            />
            <SelectInput
              label={s.reason}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              options={reasonOptions}
            />
            {adjustError && <div className="hint">{adjustError}</div>}
          </div>
        </Modal>
      )}

      {historyProduct && (
        <Modal
          title={`${s.historyTitle} — ${historyProduct.name}`}
          onClose={() => setHistoryProduct(null)}
          footer={
            <button className="btn" onClick={() => setHistoryProduct(null)}>
              {s.close}
            </button>
          }
        >
          {movements === null ? (
            <div className="hint">{s.loading}</div>
          ) : movements.length === 0 ? (
            <div className="hint">{s.noMovements}</div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>{s.date}</th>
                  <th>{s.changeCol}</th>
                  <th>{s.reason}</th>
                  <th>{s.ref}</th>
                  <th>{s.balance}</th>
                  <th>{s.user}</th>
                </tr>
              </thead>
              <tbody>
                {movements.map((m) => (
                  <tr key={m.id}>
                    <td>{fmtDateTime(m.created_at, locale)}</td>
                    <td>
                      <Badge tone={m.delta >= 0 ? 'success' : 'danger'}>
                        {m.delta > 0 ? `+${m.delta}` : m.delta}
                      </Badge>
                    </td>
                    <td>{m.reason}</td>
                    <td>{m.ref}</td>
                    <td>{m.balance}</td>
                    <td>{m.user}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Modal>
      )}
    </div>
  );
}
