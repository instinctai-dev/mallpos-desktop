import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useI18n, useStrings } from '../i18n';
import { useAuth } from '../lib/auth';
import { useStore } from '../lib/store';
import { fmtDateTime } from '../lib/num';
import { pos, posList, type Sale } from '../lib/pos';
import { Badge, DataTable, ExportButton, Modal, useToast, type Column } from '../ui';
import { ReceiptView, payLabel, useReceiptPrinter } from '../components/Receipt';
import { IconPrinter } from '../components/Icons';

const dict = {
  en: { title: 'Sales', method: 'Payment', status: 'Status', all: 'All', number: 'Receipt', date: 'Date', customer: 'Customer', cashier: 'Cashier', items: 'Items', total: 'Total',
    view: 'View', refund: 'Return', findReceipt: 'Find receipt by number', find: 'Find', notFound: 'No sale with that receipt number', returnTitle: 'Return items from #{n}', returnQty: 'Return qty',
    sold: 'Sold', returned: 'Returned', note: 'Reason / note', confirmReturn: 'Confirm return', refundDue: 'Refund due', returnedOk: 'Return recorded. Stock was updated.', nothing: 'Select at least one item',
    pending: 'Refunded so far', exportTitle: 'Sales' },
  ar: { title: 'المبيعات', method: 'الدفع', status: 'الحالة', all: 'الكل', number: 'الإيصال', date: 'التاريخ', customer: 'العميل', cashier: 'الكاشير', items: 'الأصناف', total: 'الإجمالي',
    view: 'عرض', refund: 'إرجاع', findReceipt: 'ابحث عن إيصال برقمه', find: 'بحث', notFound: 'لا يوجد بيع بهذا الرقم', returnTitle: 'إرجاع أصناف من #{n}', returnQty: 'كمية الإرجاع',
    sold: 'المباع', returned: 'المرتجع', note: 'السبب / ملاحظة', confirmReturn: 'تأكيد الإرجاع', refundDue: 'المبلغ المسترد', returnedOk: 'تم تسجيل الإرجاع وتحديث المخزون.', nothing: 'اختر صنفاً واحداً على الأقل',
    pending: 'المسترد حتى الآن', exportTitle: 'المبيعات' }
};

export default function Sales() {
  const L = useStrings(dict);
  const { t, locale } = useI18n();
  const { hasRole } = useAuth();
  const { money, refreshLow } = useStore();
  const toast = useToast();
  const print = useReceiptPrinter();
  const [params] = useSearchParams();
  const [method, setMethod] = useState('');
  const [status, setStatus] = useState('');
  const [reload, setReload] = useState(0);
  const [view, setView] = useState<Sale | null>(null);
  const [ret, setRet] = useState<{ sale: Sale; qty: Record<number, number>; note: string } | null>(null);
  const [findNo, setFindNo] = useState('');
  const canRefund = hasRole('admin', 'manager');

  const open = async (id: number) => { try { setView(await pos<Sale>('sales.get', id)); } catch (e) { toast.push((e as Error).message, 'error'); } };
  const startReturn = async (s: Sale | number) => {
    try {
      const sale = typeof s === 'number' ? await pos<Sale>('sales.get', s) : s;
      setView(null); setRet({ sale, qty: {}, note: '' });
    } catch (e) { toast.push((e as Error).message, 'error'); }
  };
  useEffect(() => { if (params.get('returns')) document.getElementById('find-receipt')?.focus(); }, [params]);
  const find = async () => {
    const n = Number(findNo.replace('#', ''));
    const s = n ? await pos<Sale | null>('sales.byNumber', n) : null;
    if (!s) { toast.push(L.notFound, 'error'); return; }
    if (canRefund) setRet({ sale: s, qty: {}, note: '' }); else setView(s);
  };
  const refundAmount = () => {
    if (!ret) return 0;
    const s = ret.sale;
    return (s.items ?? []).reduce((sum, i) => {
      const q = ret.qty[i.id] ?? 0;
      const net = i.price * q * (1 - (s.subtotal ? s.discount / s.subtotal : 0));
      return sum + net + net * s.tax_rate / 100;
    }, 0);
  };
  const confirmReturn = async () => {
    if (!ret) return;
    const items = Object.entries(ret.qty).filter(([, q]) => q > 0).map(([id, qty]) => ({ saleItemId: Number(id), qty }));
    if (!items.length) { toast.push(L.nothing, 'error'); return; }
    try {
      await pos('sales.refund', { saleId: ret.sale.id, items, note: ret.note });
      toast.push(L.returnedOk, 'success'); setRet(null); setReload((n) => n + 1); void refreshLow();
    } catch (e) { toast.push((e as Error).message, 'error'); }
  };
  const tone = (s: Sale['status']) => (s === 'completed' ? 'success' : s === 'partial' ? 'warning' : 'danger');
  const columns: Column<Sale>[] = [
    { key: 'number', header: L.number, sortable: true, render: (r) => `#${r.number}` },
    { key: 'created_at', header: L.date, sortable: true, render: (r) => fmtDateTime(r.created_at, locale) },
    { key: 'customer', header: L.customer, sortable: true, render: (r) => r.customer ?? '-' },
    { key: 'cashier', header: L.cashier, sortable: true, render: (r) => r.cashier ?? '-' },
    { key: 'items_count', header: L.items, render: (r) => r.items_count },
    { key: 'total', header: L.total, sortable: true, render: (r) => money(r.total) },
    { key: 'payment_method', header: L.method, sortable: true, render: (r) => payLabel(r.payment_method, t as never) },
    { key: 'status', header: L.status, sortable: true, render: (r) => <Badge tone={tone(r.status)}>{t(`status.${r.status}` as never)}</Badge> }
  ];
  const getExport = async () => ({
    title: L.exportTitle,
    columns: [['number', L.number], ['created_at', L.date], ['customer', L.customer], ['cashier', L.cashier], ['subtotal', 'Subtotal'], ['discount', 'Discount'], ['tax', 'Tax'], ['total', L.total], ['payment_method', L.method], ['status', L.status]].map(([key, label]) => ({ key, label })),
    rows: await pos<Record<string, unknown>[]>('export.rows', 'sales')
  });
  const filters = { method, status };

  return (
    <>
      <div className="page-head">
        <h1>{L.title}</h1>
        <div className="toolbar">
          <input id="find-receipt" className="input" style={{ width: 200 }} placeholder={L.findReceipt} value={findNo} onChange={(e) => setFindNo(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void find()} />
          <button className="btn" onClick={() => void find()}>{L.find}</button>
          <select className="select" style={{ width: 'auto' }} value={method} onChange={(e) => setMethod(e.target.value)} aria-label={L.method}>
            <option value="">{L.method}: {L.all}</option><option value="cash">{t('pay.cash')}</option><option value="card">{t('pay.card')}</option><option value="wallet">{t('pay.wallet')}</option>
          </select>
          <select className="select" style={{ width: 'auto' }} value={status} onChange={(e) => setStatus(e.target.value)} aria-label={L.status}>
            <option value="">{L.status}: {L.all}</option><option value="completed">{t('status.completed')}</option><option value="partial">{t('status.partial')}</option><option value="refunded">{t('status.refunded')}</option>
          </select>
          <ExportButton getData={getExport} />
        </div>
      </div>
      <DataTable<Sale> columns={columns} fetch={posList<Sale>('sales.list')} reloadKey={reload} filters={filters}
        rowActions={(r) => (<div className="row-gap" style={{ justifyContent: 'flex-end' }}>
          <button className="btn sm" onClick={() => void open(r.id)}>{L.view}</button>
          {canRefund && r.status !== 'refunded' && <button className="btn sm" onClick={() => void startReturn(r.id)}>{L.refund}</button>}
        </div>)} />
      {view && (
        <Modal title={`${L.number} #${view.number}`} onClose={() => setView(null)}
          footer={<>
            {canRefund && view.status !== 'refunded' && <button className="btn" onClick={() => void startReturn(view)}>{L.refund}</button>}
            <button className="btn primary" onClick={() => void print(view).catch((e) => toast.push((e as Error).message, 'error'))}><IconPrinter size={16} /> {t('receipt.print')}</button></>}>
          <ReceiptView sale={view} />
          {view.refunded > 0 && <p className="hint" style={{ textAlign: 'center' }}>{L.pending}: {money(view.refunded)}</p>}
        </Modal>
      )}
      {ret && (
        <Modal title={L.returnTitle.replace('{n}', String(ret.sale.number))} onClose={() => setRet(null)}
          footer={<><button className="btn" onClick={() => setRet(null)}>{t('common.cancel')}</button><button className="btn primary" onClick={() => void confirmReturn()}>{L.confirmReturn}</button></>}>
          <table className="table"><thead><tr><th>{L.items}</th><th>{L.sold}</th><th>{L.returned}</th><th>{L.returnQty}</th></tr></thead>
            <tbody>{(ret.sale.items ?? []).map((i) => {
              const max = i.qty - i.returned_qty;
              return (<tr key={i.id}><td>{i.name}</td><td>{i.qty}</td><td>{i.returned_qty}</td>
                <td><input className="input" style={{ width: 80 }} type="number" min={0} max={max} disabled={max === 0} value={ret.qty[i.id] ?? 0}
                  onChange={(e) => setRet({ ...ret, qty: { ...ret.qty, [i.id]: Math.max(0, Math.min(max, Math.floor(Number(e.target.value) || 0))) } })} /></td></tr>);
            })}</tbody></table>
          <div className="field" style={{ marginTop: 12 }}><label>{L.note}</label><input className="input" value={ret.note} onChange={(e) => setRet({ ...ret, note: e.target.value })} /></div>
          <p><b>{L.refundDue}: {money(Math.round(refundAmount() * 100) / 100)}</b></p>
        </Modal>
      )}
    </>
  );
}
