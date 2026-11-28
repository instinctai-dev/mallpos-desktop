import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useI18n } from '../i18n';
import { useStore } from '../lib/store';
import { pos, type Sale } from '../lib/pos';
import { fmtTime } from '../lib/num';
import { CartPanel, CustomerPicker } from '../components/CartPanel';
import { Catalog } from './Pos';
import { Thumb } from '../components/ProductTile';
import { IconBarcode, IconDrawer, IconReturn, IconUserPlus } from '../components/Icons';
import { useCart } from '../lib/cart';
import { useToast } from '../ui';
import { payLabel } from '../components/Receipt';

interface Summary {
  today: { orders: number; revenue: number; items: number; avg: number };
  recent: (Sale & { items_count: number })[];
  top: { name: string; sold: number; image: string | null; emoji: string | null }[];
}

export default function Home() {
  const { t, locale } = useI18n();
  const { money } = useStore();
  const nav = useNavigate();
  const cart = useCart();
  const toast = useToast();
  const [d, setD] = useState<Summary | null>(null);
  const [pick, setPick] = useState(false);
  const load = useCallback(() => { void pos<Summary>('dashboard.summary').then(setD); }, []);
  useEffect(() => { load(); window.addEventListener('mallpos:sale-complete', load); return () => window.removeEventListener('mallpos:sale-complete', load); }, [load]);
  const drawer = async () => {
    try { await pos('drawer.open', { note: 'Manual open' }); toast.push(t('quick.drawerOpened'), 'success'); } catch (e) { toast.push((e as Error).message, 'error'); }
  };
  return (
    <div className="pos-split">
      <div className="pos-main">
        <Catalog />
        <div className="quick-row">
          <button className="quick blue" onClick={() => { window.dispatchEvent(new Event('mallpos:focus-scan')); toast.push(t('quick.scanHint'), 'info'); }}><IconBarcode size={30} />{t('quick.scan')}<small>{t('quick.scanSub')}</small></button>
          <button className="quick green" onClick={() => setPick(true)}><IconUserPlus size={30} />{t('quick.customer')}<small>{t('quick.customerSub')}</small></button>
          <button className="quick purple" onClick={() => nav('/sales?returns=1')}><IconReturn size={30} />{t('quick.return')}<small>{t('quick.returnSub')}</small></button>
          <button className="quick orange" onClick={() => void drawer()}><IconDrawer size={30} />{t('quick.drawer')}<small>{t('quick.drawerSub')}</small></button>
        </div>
        <div className="tables-row">
          <div className="mini-card">
            <div className="mini-head"><h4>{t('home.recent')}</h4><button className="link-btn" onClick={() => nav('/sales')}>{t('home.viewAll')}</button></div>
            <table className="mini-table">
              <thead><tr><th>#</th><th>{t('home.time')}</th><th>{t('home.items')}</th><th>{t('home.total')}</th><th>{t('home.payment')}</th><th>{t('home.status')}</th></tr></thead>
              <tbody>
                {d?.recent.map((s) => (
                  <tr key={s.id}><td>#{s.number}</td><td>{fmtTime(s.created_at, locale)}</td><td>{s.items_count}</td><td>{money(s.total)}</td><td>{payLabel(s.payment_method, t as never)}</td>
                    <td><span className={`status-pill ${s.status}`}>{t(`status.${s.status}` as never)}</span></td></tr>
                ))}
              </tbody>
            </table>
            {d && d.recent.length === 0 && <div className="empty">{t('common.empty')}</div>}
          </div>
          <div className="mini-card">
            <div className="mini-head"><h4>{t('home.top')}</h4><button className="link-btn" onClick={() => nav('/reports')}>{t('home.viewAll')}</button></div>
            <ol className="top-list">
              {d?.top.map((p, i) => (
                <li key={p.name}><span>{i + 1}</span><Thumb p={p} cls="top-thumb" /><span>{p.name}</span><span className="top-sold">{t('home.sold', { n: p.sold })}</span></li>
              ))}
            </ol>
          </div>
        </div>
      </div>
      <CartPanel />
      {pick && <CustomerPicker onClose={() => setPick(false)} onPick={(c) => { cart.setCustomer(c); setPick(false); }} />}
    </div>
  );
}
