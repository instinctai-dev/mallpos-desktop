import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import { useStore } from '../lib/store';
import { useCart } from '../lib/cart';
import { useToast, Modal, TextInput } from '../ui';
import { pos, type Customer, type Sale } from '../lib/pos';
import { call } from '../lib/api';
import { ReceiptView, useReceiptPrinter } from './Receipt';
import { Thumb } from './ProductTile';
import { IconCard, IconCart, IconMinus, IconPhone, IconPlus, IconPrinter, IconTrash, IconWallet } from './Icons';

export function CartPanel() {
  const { t } = useI18n();
  const { settings, money, refreshLow } = useStore();
  const cart = useCart();
  const toast = useToast();
  const print = useReceiptPrinter();
  const [cashOpen, setCashOpen] = useState(false);
  const [received, setReceived] = useState('');
  const [done, setDone] = useState<Sale | null>(null);
  const [busy, setBusy] = useState(false);
  const [devices, setDevices] = useState<{ printers: number } | null>(null);
  const [custOpen, setCustOpen] = useState(false);

  useEffect(() => { void call<{ printers: number }>('pos:devices').then(setDevices).catch(() => setDevices({ printers: 0 })); }, []);

  const complete = async (paid?: number) => {
    if (busy || cart.lines.length === 0) return;
    setBusy(true);
    try {
      const sale = await pos<Sale>('sales.create', {
        items: cart.lines.map((l) => ({ productId: l.product.id, qty: l.qty })), customerId: cart.customer?.id ?? null,
        discount: cart.discount, discountType: cart.discountType, paymentMethod: cart.method, paid
      });
      setCashOpen(false); setReceived(''); cart.clear(); setDone(sale);
      void refreshLow();
      window.dispatchEvent(new Event('mallpos:sale-complete'));
    } catch (e) { toast.push((e as Error).message, 'error'); }
    finally { setBusy(false); }
  };
  const start = () => { if (cart.lines.length === 0) return; if (cart.method === 'cash') { setReceived(''); setCashOpen(true); } else void complete(); };

  // F5 completes the sale (as shown on the button). Esc is handled by modals.
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'F5') { e.preventDefault(); if (!cashOpen && !done) start(); } };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });
  useEffect(() => {
    const clear = () => { cart.clear(); };
    window.addEventListener('mallpos:clear-cart', clear);
    return () => window.removeEventListener('mallpos:clear-cart', clear);
  });

  const recv = Number(received);
  const quick = Array.from(new Set([Math.ceil(cart.total), Math.ceil(cart.total / 10) * 10, Math.ceil(cart.total / 50) * 50, Math.ceil(cart.total / 100) * 100])).filter((x) => x >= cart.total);

  return (
    <aside className="cart">
      <div className="cart-head">
        <h3><IconCart size={24} />{t('cart.title')}</h3>
        <button className="cart-clear" onClick={cart.clear} disabled={cart.lines.length === 0}>{t('cart.clear')} <IconTrash size={16} /></button>
      </div>
      <div className="cart-cust">
        {cart.customer ? <span><b>{cart.customer.name}</b> · {t('cart.points', { n: cart.customer.points })}</span> : <span>{t('cart.noCustomer')}</span>}
        <span className="row-gap">
          {cart.customer && <button className="link-btn" onClick={() => cart.setCustomer(null)}>{t('common.delete')}</button>}
          <button className="link-btn" onClick={() => setCustOpen(true)}>{cart.customer ? t('cart.change') : t('cart.attach')}</button>
        </span>
      </div>
      <div className="cart-lines">
        {cart.lines.length === 0 && <div className="cart-empty">{t('cart.empty')}</div>}
        {cart.lines.map((l) => (
          <div className="line" key={l.product.id}>
            <Thumb p={l.product} cls="line-img" />
            <div><div className="line-name">{l.product.name}</div><div className="line-sub">{l.product.sku} · {money(l.product.price)}</div></div>
            <div className="line-price">{money(l.product.price * l.qty)}</div>
            <div className="line-ctrl">
              <span className="stepper">
                <button onClick={() => { if (cart.setQty(l.product.id, l.qty - 1)) toast.push(t('pos.noMoreStock', { name: l.product.name }), 'error'); }} aria-label="-"><IconMinus size={14} /></button>
                <input value={l.qty} inputMode="numeric" onChange={(e) => { const n = Math.floor(Number(e.target.value)); if (Number.isFinite(n) && cart.setQty(l.product.id, n)) toast.push(t('pos.noMoreStock', { name: l.product.name }), 'error'); }} />
                <button onClick={() => { if (cart.setQty(l.product.id, l.qty + 1)) toast.push(t('pos.noMoreStock', { name: l.product.name }), 'error'); }} aria-label="+"><IconPlus size={14} /></button>
              </span>
              <button className="line-del" onClick={() => cart.remove(l.product.id)} aria-label={t('common.delete')}><IconTrash size={18} /></button>
            </div>
          </div>
        ))}
      </div>
      <div className="cart-sum">
        <div className="sum-row"><span>{t('cart.subtotal')}</span><span>{money(cart.subtotal)}</span></div>
        <div className="sum-row"><span>{t('cart.discount')}</span>
          <span className="disc-edit">
            <button onClick={() => cart.setDiscount(cart.discount, cart.discountType === 'amount' ? 'percent' : 'amount')} title={t('cart.discountType')}>{cart.discountType === 'amount' ? settings.currency : '%'}</button>
            <input type="number" min="0" step="0.01" value={cart.discount || ''} placeholder="0" onChange={(e) => cart.setDiscount(Number(e.target.value) || 0, cart.discountType)} />
            <span>{cart.discountAmount > 0 ? '-' + money(cart.discountAmount) : money(0)}</span>
          </span>
        </div>
        <div className="sum-row"><span>{t('cart.tax')} ({settings.taxRate}%)</span><span>{money(cart.tax)}</span></div>
      </div>
      <div className="total-row"><span>{t('cart.total')}</span><b>{money(cart.total)}</b></div>
      <div className="pay-title">{t('cart.method')}</div>
      <div className="pay-grid">
        {([['cash', <IconWallet key="c" size={22} />, 'pay.cash'], ['card', <IconCard key="d" size={22} />, 'pay.card'], ['wallet', <IconPhone key="w" size={22} />, 'pay.wallet']] as const).map(([m, ic, k]) => (
          <button key={m} className={`pay ${cart.method === m ? 'active' : ''}`} onClick={() => cart.setMethod(m)}>{ic}{t(k)}</button>
        ))}
      </div>
      <button className="complete" disabled={cart.lines.length === 0 || busy} onClick={start}><IconCard size={22} />{t('cart.complete')}<kbd>F5</kbd></button>
      <div className="cart-devices">
        <span className={devices && devices.printers === 0 ? 'off' : ''}><IconPrinter size={15} />{devices && devices.printers === 0 ? t('dev.noPrinter') : t('dev.printer')}</span>
        <span>{t('dev.scanner')}</span>
        <span>{t('dev.terminal')}</span>
      </div>

      {cashOpen && (
        <Modal title={t('cash.title')} onClose={() => setCashOpen(false)}
          footer={<><button className="btn" onClick={() => setCashOpen(false)}>{t('common.cancel')}</button>
            <button className="btn primary" disabled={busy || !(recv >= cart.total)} onClick={() => void complete(recv)}>{t('cart.complete')}</button></>}>
          <div className="big-total">{money(cart.total)}</div>
          <div className="quick-amounts">{quick.map((q) => <button key={q} className="btn" onClick={() => setReceived(String(q))}>{money(q)}</button>)}</div>
          <TextInput label={t('cash.received')} type="number" min="0" step="0.01" value={received} autoFocus onChange={(e) => setReceived(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && recv >= cart.total) void complete(recv); }} />
          <p className="hint">{recv >= cart.total ? `${t('receipt.change')}: ${money(Math.round((recv - cart.total) * 100) / 100)}` : t('cash.short')}</p>
        </Modal>
      )}
      {done && (
        <Modal title={t('sale.done', { n: done.number })} onClose={() => setDone(null)}
          footer={<><button className="btn" onClick={() => void print(done).catch((e) => toast.push((e as Error).message, 'error'))}><IconPrinter size={16} /> {t('receipt.print')}</button>
            <button className="btn primary" onClick={() => setDone(null)}>{t('sale.new')}</button></>}>
          <ReceiptView sale={done} />
        </Modal>
      )}
      {custOpen && <CustomerPicker onClose={() => setCustOpen(false)} onPick={(c) => { cart.setCustomer(c); setCustOpen(false); }} />}
    </aside>
  );
}

export function CustomerPicker({ onClose, onPick }: { onClose: () => void; onPick: (c: Customer) => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<Customer[]>([]);
  const [form, setForm] = useState<{ name: string; phone: string } | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => { const h = setTimeout(() => void pos<Customer[]>('customers.search', q).then(setRows), 120); return () => clearTimeout(h); }, [q]);
  const create = async () => {
    try { onPick(await pos<Customer>('customers.save', { name: form!.name, phone: form!.phone })); toast.push(t('common.saved'), 'success'); }
    catch (e) { setErr((e as Error).message); }
  };
  return (
    <Modal title={form ? t('cust.new') : t('cust.pick')} onClose={onClose}
      footer={form ? <><button className="btn" onClick={() => setForm(null)}>{t('common.cancel')}</button><button className="btn primary" onClick={() => void create()}>{t('common.save')}</button></>
        : <button className="btn primary" onClick={() => { setErr(''); setForm({ name: '', phone: '' }); }}>+ {t('cust.new')}</button>}>
      {form ? (
        <>
          <TextInput label={t('cust.name')} value={form.name} autoFocus onChange={(e) => setForm({ ...form, name: e.target.value })} error={err} />
          <TextInput label={t('cust.phone')} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </>
      ) : (
        <>
          <input className="input" autoFocus placeholder={t('common.search')} value={q} onChange={(e) => setQ(e.target.value)} />
          <div style={{ marginTop: 10 }}>
            {rows.map((c) => (
              <button key={c.id} className="btn" style={{ width: '100%', justifyContent: 'space-between', marginBottom: 6 }} onClick={() => onPick(c)}>
                <span>{c.name} <span className="muted-inline">{c.phone}</span></span><span>{t('cart.points', { n: c.points })}</span>
              </button>
            ))}
            {rows.length === 0 && <div className="empty">{t('common.empty')}</div>}
          </div>
        </>
      )}
    </Modal>
  );
}
