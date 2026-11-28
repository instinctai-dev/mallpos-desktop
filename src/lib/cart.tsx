import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { r2 } from './num';
import { useStore } from './store';
import type { Customer, PayMethod, Product } from './pos';

export interface CartLine { product: Product; qty: number }
interface CartCtx {
  lines: CartLine[]; customer: Customer | null; discount: number; discountType: 'amount' | 'percent'; method: PayMethod;
  add: (p: Product, qty?: number) => string | null; setQty: (id: number, qty: number) => string | null; remove: (id: number) => void;
  setCustomer: (c: Customer | null) => void; setDiscount: (v: number, type?: 'amount' | 'percent') => void; setMethod: (m: PayMethod) => void; clear: () => void;
  subtotal: number; discountAmount: number; tax: number; total: number; count: number;
}
const Ctx = createContext<CartCtx>(null as never);

/** The sale in progress, shared by Home, POS and the top bar barcode field. */
export function CartProvider({ children }: { children: ReactNode }) {
  const { settings } = useStore();
  const [lines, setLines] = useState<CartLine[]>([]);
  const [customer, setCustomerState] = useState<Customer | null>(null);
  const [discount, setDisc] = useState(0);
  const [discountType, setDiscType] = useState<'amount' | 'percent'>('amount');
  const [method, setMethod] = useState<PayMethod>('cash');

  const add = useCallback((p: Product, qty = 1) => {
    let err: string | null = null;
    setLines((ls) => {
      const cur = ls.find((l) => l.product.id === p.id);
      const next = (cur?.qty ?? 0) + qty;
      if (next > p.stock) { err = 'stock'; return ls; }
      return cur ? ls.map((l) => (l.product.id === p.id ? { ...l, qty: next } : l)) : [...ls, { product: p, qty }];
    });
    return err;
  }, []);
  const setQty = useCallback((id: number, qty: number) => {
    let err: string | null = null;
    setLines((ls) => ls.flatMap((l) => {
      if (l.product.id !== id) return [l];
      if (qty <= 0) return [];
      if (qty > l.product.stock) { err = 'stock'; return [l]; }
      return [{ ...l, qty }];
    }));
    return err;
  }, []);
  const remove = useCallback((id: number) => setLines((ls) => ls.filter((l) => l.product.id !== id)), []);
  const setCustomer = useCallback((c: Customer | null) => {
    setCustomerState(c);
    if (c && c.discount_pct > 0) { setDisc(c.discount_pct); setDiscType('percent'); }
  }, []);
  const setDiscount = useCallback((v: number, type: 'amount' | 'percent' = 'amount') => { setDisc(Math.max(0, v)); setDiscType(type); }, []);
  const clear = useCallback(() => { setLines([]); setCustomerState(null); setDisc(0); setDiscType('amount'); setMethod('cash'); }, []);

  const value = useMemo(() => {
    const subtotal = r2(lines.reduce((s, l) => s + l.product.price * l.qty, 0));
    const raw = discountType === 'percent' ? subtotal * Math.min(discount, 100) / 100 : discount;
    const discountAmount = Math.min(r2(raw), subtotal);
    const tax = r2((subtotal - discountAmount) * settings.taxRate / 100);
    return { lines, customer, discount, discountType, method, add, setQty, remove, setCustomer, setDiscount, setMethod, clear, subtotal, discountAmount, tax, total: r2(subtotal - discountAmount + tax), count: lines.reduce((s, l) => s + l.qty, 0) };
  }, [lines, customer, discount, discountType, method, add, setQty, remove, setCustomer, setDiscount, clear, settings.taxRate]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useCart = () => useContext(Ctx);
