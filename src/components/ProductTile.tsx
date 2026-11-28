import { useI18n } from '../i18n';
import { useStore } from '../lib/store';
import type { Product } from '../lib/pos';
import { IconPlus } from './Icons';

export function Thumb({ p, cls = 'prod-img' }: { p: Pick<Product, 'image' | 'emoji'>; cls?: string }) {
  return <div className={cls}>{p.image ? <img src={p.image} alt="" /> : <span>{p.emoji || '📦'}</span>}</div>;
}

export function ProductTile({ p, onAdd }: { p: Product; onAdd: (p: Product) => void }) {
  const { t } = useI18n();
  const { money } = useStore();
  const state = p.stock <= 0 ? 'out' : p.stock <= p.min_stock ? 'low' : 'ok';
  return (
    <button className="prod" disabled={p.stock <= 0} onClick={() => onAdd(p)} title={p.name}>
      <Thumb p={p} />
      <div className="prod-name">{p.name}</div>
      <div className="prod-price">{money(p.price)}</div>
      <div className="prod-foot">
        <span className={`stock-pill ${state === 'ok' ? '' : state}`}>{state === 'out' ? t('stock.out') : state === 'low' ? t('stock.low', { n: p.stock }) : t('stock.in')}</span>
        <span className="prod-add"><IconPlus /></span>
      </div>
    </button>
  );
}
