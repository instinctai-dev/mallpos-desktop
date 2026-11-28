import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { pos, type StoreSettings } from './pos';
import { useAuth } from './auth';
import { useI18n } from '../i18n';

const DEFAULTS: StoreSettings = { storeName: 'MallPOS', storeAddress: '', storePhone: '', currency: '$', taxRate: 14, receiptFooter: '', loyaltyPerUnit: 10, nextSaleNumber: 1 };
interface StoreCtx { settings: StoreSettings; reload: () => Promise<void>; money: (n: number) => string; lowStock: number; refreshLow: () => Promise<void> }
const Ctx = createContext<StoreCtx>(null as never);

/** Store settings (currency, tax, store name) and the money formatter used everywhere. */
export function StoreProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { locale } = useI18n();
  const [settings, setSettings] = useState<StoreSettings>(DEFAULTS);
  const [lowStock, setLow] = useState(0);
  const reload = useCallback(async () => { if (user) setSettings(await pos<StoreSettings>('settings.store')); }, [user]);
  const refreshLow = useCallback(async () => {
    if (!user) return;
    const s = await pos<{ low: number; out: number }>('inventory.summary');
    setLow(s.low + s.out);
  }, [user]);
  useEffect(() => { void reload(); void refreshLow(); }, [reload, refreshLow]);
  const money = useMemo(() => {
    const nf = new Intl.NumberFormat(locale === 'ar-EG' ? 'en-US' : locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return (n: number) => `${n < 0 ? '-' : ''}${settings.currency}${nf.format(Math.abs(n))}`;
  }, [settings.currency, locale]);
  return <Ctx.Provider value={{ settings, reload, money, lowStock, refreshLow }}>{children}</Ctx.Provider>;
}
export const useStore = () => useContext(Ctx);
