import { useEffect, useRef, useState } from 'react';
import { pos, type Report } from '../lib/pos';
import { useStore } from '../lib/store';
import { useStrings } from '../i18n';
import {
  BarChart,
  DonutChart,
  ExportButton,
  LineChart,
  StatCard,
  useToast,
} from '../ui';

const strings = {
  en: {
    title: 'Reports',
    today: 'Today',
    last7: 'Last 7 days',
    last30: 'Last 30 days',
    thisMonth: 'This month',
    from: 'From',
    to: 'To',
    orders: 'Orders',
    netRevenue: 'Net revenue',
    avgOrder: 'Average order',
    profit: 'Profit',
    units: 'Units sold',
    discounts: 'Discounts given',
    tax: 'Tax collected',
    refunds: 'Refunds',
    dailyRevenue: 'Daily revenue',
    byMethod: 'Revenue by payment method',
    byCategory: 'Revenue by category',
    topProducts: 'Top products',
    byCashier: 'By cashier',
    name: 'Name',
    unitsCol: 'Units',
    revenue: 'Revenue',
    category: 'Category',
    cashier: 'Cashier',
    total: 'Total',
    date: 'Date',
    cash: 'Cash',
    card: 'Card',
    wallet: 'Mobile Wallet',
    empty: 'No data for this range',
    exportTitle: 'Daily report',
    loading: 'Loading…',
    loadError: 'Could not load the report',
  },
  ar: {
    title: 'التقارير',
    today: 'اليوم',
    last7: 'آخر 7 أيام',
    last30: 'آخر 30 يوماً',
    thisMonth: 'هذا الشهر',
    from: 'من',
    to: 'إلى',
    orders: 'الطلبات',
    netRevenue: 'صافي الإيرادات',
    avgOrder: 'متوسط الطلب',
    profit: 'الربح',
    units: 'الوحدات المباعة',
    discounts: 'الخصومات الممنوحة',
    tax: 'الضريبة المحصلة',
    refunds: 'المستردات',
    dailyRevenue: 'الإيرادات اليومية',
    byMethod: 'الإيرادات حسب طريقة الدفع',
    byCategory: 'الإيرادات حسب الفئة',
    topProducts: 'أفضل المنتجات',
    byCashier: 'حسب أمين الصندوق',
    name: 'الاسم',
    unitsCol: 'الوحدات',
    revenue: 'الإيرادات',
    category: 'الفئة',
    cashier: 'أمين الصندوق',
    total: 'الإجمالي',
    date: 'التاريخ',
    cash: 'نقداً',
    card: 'بطاقة',
    wallet: 'المحفظة الإلكترونية',
    empty: 'لا توجد بيانات لهذه الفترة',
    exportTitle: 'تقرير يومي',
    loading: 'جارٍ التحميل…',
    loadError: 'تعذر تحميل التقرير',
  },
};

type Preset = 'today' | '7' | '30' | 'month' | 'custom';

const pad = (n: number): string => String(n).padStart(2, '0');

const toInput = (d: Date): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const startISO = (value: string): string => {
  const parts = value.split('-');
  return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])).toISOString();
};

const endExclusiveISO = (value: string): string => {
  const parts = value.split('-');
  return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]) + 1).toISOString();
};

const rangeFor = (preset: Exclude<Preset, 'custom'>): { from: string; to: string } => {
  const now = new Date();
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let start = end;
  if (preset === '7') {
    start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 6);
  } else if (preset === '30') {
    start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 29);
  } else if (preset === 'month') {
    start = new Date(end.getFullYear(), end.getMonth(), 1);
  }
  return { from: toInput(start), to: toInput(end) };
};

const shortDay = (day: string): string => {
  const parts = day.split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}` : day;
};

export default function Reports() {
  const s = useStrings(strings);
  const toast = useToast();
  const { money } = useStore();

  const initial = rangeFor('30');
  const [preset, setPreset] = useState<Preset>('30');
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const requestId = useRef(0);

  useEffect(() => {
    if (!from || !to || from > to) return;
    const id = requestId.current + 1;
    requestId.current = id;
    setLoading(true);
    pos<Report>('reports.get', { from: startISO(from), to: endExclusiveISO(to) })
      .then((data) => {
        if (requestId.current === id) setReport(data);
      })
      .catch(() => {
        if (requestId.current === id) {
          setReport(null);
          toast.push(s.loadError, 'error');
        }
      })
      .finally(() => {
        if (requestId.current === id) setLoading(false);
      });
  }, [from, to]);

  const applyPreset = (p: Exclude<Preset, 'custom'>) => {
    const r = rangeFor(p);
    setPreset(p);
    setFrom(r.from);
    setTo(r.to);
  };

  const methodLabel = (method: 'cash' | 'card' | 'wallet'): string =>
    method === 'cash' ? s.cash : method === 'card' ? s.card : s.wallet;

  const totals = report?.totals;
  const daily = (report?.daily ?? []).map((d) => ({
    label: shortDay(d.day),
    value: Math.round(d.revenue),
  }));
  const methods = (report?.byMethod ?? []).map((m) => ({
    label: methodLabel(m.method),
    value: Math.round(m.total),
  }));
  const categories = (report?.byCategory ?? []).map((c) => ({
    label: c.category,
    value: Math.round(c.revenue),
  }));

  const getExport = async () => ({
    title: s.exportTitle,
    columns: [
      { key: 'date', label: s.date },
      { key: 'orders', label: s.orders },
      { key: 'revenue', label: s.revenue },
    ],
    rows: (report?.daily ?? []).map((d) => ({
      date: d.day,
      orders: d.orders,
      revenue: d.revenue,
    })),
  });

  return (
    <div>
      <div className="page-head">
        <h1>{s.title}</h1>
        <div className="toolbar">
          <ExportButton getData={getExport} />
        </div>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="seg">
            {(['today', '7', '30', 'month'] as const).map((p) => (
              <button
                key={p}
                type="button"
                className={preset === p ? 'active' : ''}
                onClick={() => applyPreset(p)}
              >
                {p === 'today'
                  ? s.today
                  : p === '7'
                    ? s.last7
                    : p === '30'
                      ? s.last30
                      : s.thisMonth}
              </button>
            ))}
          </div>
          <span className="hint">{s.from}</span>
          <input
            type="date"
            className="input"
            value={from}
            max={to}
            onChange={(e) => {
              setPreset('custom');
              setFrom(e.target.value);
            }}
          />
          <span className="hint">{s.to}</span>
          <input
            type="date"
            className="input"
            value={to}
            min={from}
            onChange={(e) => {
              setPreset('custom');
              setTo(e.target.value);
            }}
          />
          {loading ? <span className="hint">{s.loading}</span> : null}
        </div>
      </div>

      <div className="stats">
        <StatCard label={s.orders} value={totals?.orders ?? 0} />
        <StatCard label={s.netRevenue} value={money(totals?.netRevenue ?? 0)} />
        <StatCard label={s.avgOrder} value={money(totals?.avgOrder ?? 0)} />
        <StatCard label={s.profit} value={money(totals?.profit ?? 0)} tone="success" />
        <StatCard label={s.units} value={totals?.units ?? 0} />
        <StatCard label={s.discounts} value={money(totals?.discounts ?? 0)} />
        <StatCard label={s.tax} value={money(totals?.tax ?? 0)} />
        <StatCard label={s.refunds} value={money(totals?.refunds ?? 0)} />
      </div>

      <div className="grid-2">
        <div className="card">
          <h3>{s.dailyRevenue}</h3>
          <LineChart data={daily} />
        </div>
        <div className="card">
          <h3>{s.byMethod}</h3>
          <DonutChart data={methods} />
        </div>
      </div>

      <div className="card">
        <h3>{s.byCategory}</h3>
        <BarChart data={categories} />
      </div>

      <div className="card">
        <h3>{s.topProducts}</h3>
        <table className="table">
          <thead>
            <tr>
              <th>{s.name}</th>
              <th>{s.unitsCol}</th>
              <th>{s.revenue}</th>
            </tr>
          </thead>
          <tbody>
            {report && report.topProducts.length > 0 ? (
              report.topProducts.map((p, i) => (
                <tr key={`${p.name}-${i}`}>
                  <td>{p.name}</td>
                  <td>{p.units}</td>
                  <td>{money(p.revenue)}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={3} className="hint">
                  {s.empty}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3>{s.byCategory}</h3>
        <table className="table">
          <thead>
            <tr>
              <th>{s.category}</th>
              <th>{s.unitsCol}</th>
              <th>{s.revenue}</th>
            </tr>
          </thead>
          <tbody>
            {report && report.byCategory.length > 0 ? (
              report.byCategory.map((c, i) => (
                <tr key={`${c.category}-${i}`}>
                  <td>{c.category}</td>
                  <td>{c.units}</td>
                  <td>{money(c.revenue)}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={3} className="hint">
                  {s.empty}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3>{s.byCashier}</h3>
        <table className="table">
          <thead>
            <tr>
              <th>{s.cashier}</th>
              <th>{s.orders}</th>
              <th>{s.total}</th>
            </tr>
          </thead>
          <tbody>
            {report && report.byCashier.length > 0 ? (
              report.byCashier.map((c, i) => (
                <tr key={`${c.cashier}-${i}`}>
                  <td>{c.cashier}</td>
                  <td>{c.orders}</td>
                  <td>{money(c.total)}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={3} className="hint">
                  {s.empty}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
