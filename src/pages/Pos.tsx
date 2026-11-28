import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useI18n } from '../i18n';
import { useCart } from '../lib/cart';
import { pos, type Category, type Product } from '../lib/pos';
import { ProductTile } from '../components/ProductTile';
import { CartPanel } from '../components/CartPanel';
import { CategoryIcon, IconSearch } from '../components/Icons';
import { useToast } from '../ui';
import type { ListResult } from '../../shared/types';

/** Category tiles + product grid (shared by Home and POS). */
export function Catalog({ big, search }: { big?: boolean; search?: string }) {
  const { t } = useI18n();
  const cart = useCart();
  const toast = useToast();
  const [cats, setCats] = useState<Category[]>([]);
  const [cat, setCat] = useState<number | null>(null);
  const [rows, setRows] = useState<Product[]>([]);
  const load = useCallback(async () => {
    const r = await pos<ListResult<Product>>('products.list', { search, pageSize: 200, sort: 'name', dir: 'asc', filters: cat ? { category_id: cat } : {} });
    setRows(r.rows);
  }, [cat, search]);
  useEffect(() => { void pos<Category[]>('categories.list').then(setCats); }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { window.addEventListener('mallpos:sale-complete', load); return () => window.removeEventListener('mallpos:sale-complete', load); }, [load]);
  const add = (p: Product) => {
    if (cart.add(p)) toast.push(t('pos.noMoreStock', { name: p.name }), 'error');
  };
  return (
    <>
      <div className="cat-row">
        <button className={`cat-tile ${cat === null ? 'active' : ''}`} onClick={() => setCat(null)}><CategoryIcon name="grid" size={26} />{t('cat.all')}</button>
        {cats.slice(0, 8).map((c) => (
          <button key={c.id} className={`cat-tile ${cat === c.id ? 'active' : ''}`} onClick={() => setCat(c.id)}><CategoryIcon name={c.icon} size={26} />{c.name}</button>
        ))}
      </div>
      <div className={`prod-grid ${big ? 'big' : ''}`}>{rows.map((p) => <ProductTile key={p.id} p={p} onAdd={add} />)}</div>
      {rows.length === 0 && <div className="empty">{t('common.empty')}</div>}
    </>
  );
}

export default function Pos() {
  const { t } = useI18n();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  useEffect(() => { setQ(params.get('q') ?? ''); }, [params]);
  const [debounced, setDebounced] = useState(q);
  useEffect(() => { const h = setTimeout(() => setDebounced(q), 150); return () => clearTimeout(h); }, [q]);
  return (
    <div className="pos-split">
      <div className="pos-main">
        <div className="pos-search"><IconSearch size={18} /><input placeholder={t('pos.search')} value={q} onChange={(e) => { setQ(e.target.value); setParams(e.target.value ? { q: e.target.value } : {}, { replace: true }); }} autoFocus /></div>
        <Catalog big search={debounced} />
      </div>
      <CartPanel />
    </div>
  );
}
