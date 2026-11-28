import { useEffect, useRef, useState, type ReactNode } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useI18n, type Key } from '../i18n';
import { useStore } from '../lib/store';
import { useCart } from '../lib/cart';
import { pos, type Product } from '../lib/pos';
import { useToast } from './Toast';
import { Modal } from './Modal';
import { TextInput } from './Form';
import { call } from '../lib/api';
import { IconBarcode, IconBell, IconChevron, IconCustomers, IconHome, IconInventory, IconPos, IconProducts, IconReports, IconSales, IconSearch, IconSettings, IconStore, IconUsers } from '../components/Icons';

export interface NavItem { to: string; label: Key; icon: ReactNode; roles?: ('admin' | 'manager' | 'user')[] }

/** Add your pages here. */
export const NAV: NavItem[] = [
  { to: '/', label: 'nav.home', icon: <IconHome /> },
  { to: '/pos', label: 'nav.pos', icon: <IconPos /> },
  { to: '/sales', label: 'nav.sales', icon: <IconSales /> },
  { to: '/products', label: 'nav.products', icon: <IconProducts /> },
  { to: '/inventory', label: 'nav.inventory', icon: <IconInventory /> },
  { to: '/customers', label: 'nav.customers', icon: <IconCustomers /> },
  { to: '/reports', label: 'nav.reports', icon: <IconReports />, roles: ['admin', 'manager'] },
  { to: '/users', label: 'nav.users', icon: <IconUsers />, roles: ['admin'] },
  { to: '/settings', label: 'nav.settings', icon: <IconSettings /> }
];

function useOutside(cb: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) cb(); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  });
  return ref;
}

export function Sidebar() {
  const { t } = useI18n();
  const { hasRole } = useAuth();
  return (
    <aside className="sidebar">
      <div className="brand">
        <span className="logo"><IconStore size={26} /></span>
        <span><span className="brand-name">Mall<b>POS</b></span><small>{t('app.tagline')}</small></span>
      </div>
      <nav className="nav">
        {NAV.filter((n) => !n.roles || hasRole(...n.roles)).map((n) => (
          <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>
            {n.icon}<span>{t(n.label)}</span>
          </NavLink>
        ))}
      </nav>
      <div className="promo" aria-hidden="true">
        <svg viewBox="0 0 200 130" className="promo-art" preserveAspectRatio="xMidYMax slice">
          <defs>
            <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1b3a6e" /><stop offset="1" stopColor="#6b4a3a" /></linearGradient>
            <linearGradient id="glow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffd9a0" /><stop offset="1" stopColor="#ff9a3c" /></linearGradient>
          </defs>
          <rect width="200" height="130" fill="url(#sky)" />
          <rect x="18" y="52" width="164" height="78" fill="#10192c" />
          <rect x="30" y="38" width="140" height="92" fill="#16223a" />
          {Array.from({ length: 5 }).map((_, r) => Array.from({ length: 9 }).map((__, c) => (
            <rect key={`${r}-${c}`} x={36 + c * 14.5} y={46 + r * 15} width="10" height="10" rx="1" fill="url(#glow)" opacity={0.55 + ((r * 7 + c * 3) % 5) * 0.09} />
          )))}
          <rect x="84" y="98" width="32" height="32" fill="#ffb55a" opacity=".9" />
        </svg>
        <div className="promo-text"><b>{t('promo.title1')}</b><b>{t('promo.title2')}</b><b>{t('promo.title3')}</b>
          <div className="promo-foot"><span>{t('promo.more1')}<br />{t('promo.more2')}</span><span className="promo-bag"><IconStore size={30} /></span></div>
        </div>
      </div>
    </aside>
  );
}

export function ChangePasswordModal({ onClose, forced }: { onClose: () => void; forced?: boolean }) {
  const { t } = useI18n();
  const { refresh } = useAuth();
  const toast = useToast();
  const [oldPassword, setOld] = useState('');
  const [newPassword, setNew] = useState('');
  const save = async () => {
    try { await call('auth:changePassword', { oldPassword, newPassword }); await refresh(); toast.push(t('common.saved'), 'success'); onClose(); }
    catch (e) { toast.push((e as Error).message, 'error'); }
  };
  return (
    <Modal title={t('auth.changeTitle')} onClose={forced ? () => undefined : onClose}
      footer={<>{!forced && <button className="btn" onClick={onClose}>{t('common.cancel')}</button>}<button className="btn primary" onClick={save}>{t('common.save')}</button></>}>
      {forced && <p className="hint">{t('auth.mustChange')}</p>}
      <TextInput label={t('auth.old')} type="password" value={oldPassword} onChange={(e) => setOld(e.target.value)} autoFocus />
      <TextInput label={t('auth.new')} type="password" value={newPassword} onChange={(e) => setNew(e.target.value)} />
    </Modal>
  );
}

function Clock() {
  const { locale } = useI18n();
  const [now, setNow] = useState(new Date());
  useEffect(() => { const i = setInterval(() => setNow(new Date()), 15000); return () => clearInterval(i); }, []);
  return (
    <div className="clock">
      <span>{now.toLocaleDateString(locale, { month: 'short', day: '2-digit', year: 'numeric' })}</span>
      <b>{now.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}</b>
    </div>
  );
}

export function Topbar() {
  const { t } = useI18n();
  const { user, logout } = useAuth();
  const { settings, lowStock } = useStore();
  const cart = useCart();
  const toast = useToast();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [bell, setBell] = useState(false);
  const [menu, setMenu] = useState(false);
  const [pw, setPw] = useState(false);
  const [low, setLow] = useState<{ id: number; name: string; stock: number; min_stock: number }[]>([]);
  const bellRef = useOutside(() => setBell(false));
  const menuRef = useOutside(() => setMenu(false));
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { const f = () => inputRef.current?.focus(); window.addEventListener('mallpos:focus-scan', f); return () => window.removeEventListener('mallpos:focus-scan', f); }, []);
  useEffect(() => {
    if (!bell) return;
    void pos<{ lowStock: typeof low }>('dashboard.summary').then((d) => setLow(d.lowStock));
  }, [bell]);

  // Barcode scanners type the code and press Enter: an exact barcode/SKU match goes straight into the sale.
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = q.trim();
    if (!code) return;
    try {
      const p = await pos<Product | null>('products.byBarcode', code);
      if (p) {
        if (p.stock <= 0) toast.push(t('pos.outOfStock', { name: p.name }), 'error');
        else if (cart.add(p)) toast.push(t('pos.noMoreStock', { name: p.name }), 'error');
        else toast.push(t('pos.added', { name: p.name }), 'success');
        setQ('');
      } else { nav(`/pos?q=${encodeURIComponent(code)}`); }
    } catch (err) { toast.push((err as Error).message, 'error'); }
  };
  return (
    <header className="topbar">
      <form className="scan" onSubmit={(e) => void submit(e)}>
        <span className="scan-ico"><IconBarcode size={26} /></span>
        <input ref={inputRef} className="scan-input" placeholder={t('topbar.scan')} value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="submit" className="scan-go" aria-label={t('common.search')}><IconSearch size={20} /></button>
      </form>
      <div className="status-box"><span className="online-dot" /><div><b>{t('topbar.online')}</b><small>{settings.storeName}</small></div></div>
      <div className="menu-wrap" ref={bellRef}>
        <button className="icon-btn bell" onClick={() => setBell((b) => !b)} aria-label={t('topbar.notifications')}>
          <IconBell size={22} />{lowStock > 0 && <span className="dot">{Math.min(lowStock, 99)}</span>}
        </button>
        {bell && (
          <div className="menu" style={{ minWidth: 300 }}>
            <div className="menu-head">{t('topbar.lowStockTitle')}</div>
            {low.length === 0 && <div className="menu-head">{t('topbar.noNotifications')}</div>}
            {low.slice(0, 8).map((p) => (
              <button key={p.id} onClick={() => { setBell(false); nav('/inventory'); }}>{p.name} <span className="muted-inline">({p.stock} / {p.min_stock})</span></button>
            ))}
          </div>
        )}
      </div>
      <div className="menu-wrap" ref={menuRef}>
        <button className="user-btn" onClick={() => setMenu((m) => !m)} aria-label="User menu">
          <span className="avatar">{user?.name.slice(0, 1).toUpperCase()}</span>
          <span className="user-meta"><b>{user?.name}</b><small>{user && t(`role.${user.role}` as Key)}</small></span>
          <IconChevron size={16} />
        </button>
        {menu && (
          <div className="menu">
            <div className="menu-head">{user?.name} · {user && t(`role.${user.role}` as Key)}</div>
            <button onClick={() => { setMenu(false); setPw(true); }}>{t('topbar.profile')}</button>
            <button onClick={() => void logout()}>{t('topbar.logout')}</button>
          </div>
        )}
      </div>
      <Clock />
      {pw && <ChangePasswordModal onClose={() => setPw(false)} />}
    </header>
  );
}

export function AppLayout(): ReactNode {
  const { user } = useAuth();
  return (
    <div className="layout">
      <Sidebar />
      <div className="main">
        <Topbar />
        <main className="content"><Outlet /></main>
      </div>
      {user?.mustChangePassword && <ChangePasswordModal forced onClose={() => undefined} />}
    </div>
  );
}
