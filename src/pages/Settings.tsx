import { useEffect, useState } from 'react';
import { call } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useStore } from '../lib/store';
import { pos } from '../lib/pos';
import { useI18n, useStrings, languages, type Lang } from '../i18n';
import { useTheme, type ThemeMode } from '../lib/theme';
import { SelectInput, TextInput, useToast } from '../ui';

const dict = {
  en: { store: 'Store', name: 'Store name', address: 'Address', phone: 'Phone', currency: 'Currency symbol', tax: 'Tax rate (%)', loyalty: 'Spend per loyalty point', footer: 'Receipt footer', saved: 'Settings saved',
    data: 'Data', clearTx: 'Clear sales & movements', clearAll: 'Clear everything (products, customers too)', clearConfirm: 'This permanently deletes the data. Continue?', cleared: 'Data cleared', dataHelp: 'Remove the demo data to start with your real shop. Users and settings are kept.' },
  ar: { store: 'المتجر', name: 'اسم المتجر', address: 'العنوان', phone: 'الهاتف', currency: 'رمز العملة', tax: 'نسبة الضريبة (%)', loyalty: 'الإنفاق لكل نقطة ولاء', footer: 'تذييل الإيصال', saved: 'تم حفظ الإعدادات',
    data: 'البيانات', clearTx: 'مسح المبيعات وحركات المخزون', clearAll: 'مسح كل شيء (المنتجات والعملاء أيضاً)', clearConfirm: 'سيتم حذف البيانات نهائياً. متابعة؟', cleared: 'تم مسح البيانات', dataHelp: 'احذف البيانات التجريبية لتبدأ بمتجرك الحقيقي. يتم الاحتفاظ بالمستخدمين والإعدادات.' }
};

export default function Settings() {
  const { t, lang, setLang } = useI18n();
  const L = useStrings(dict);
  const { mode, setMode } = useTheme();
  const { hasRole, logout } = useAuth();
  const { settings, reload, refreshLow } = useStore();
  const toast = useToast();
  const [s, setS] = useState({ storeName: '', storeAddress: '', storePhone: '', currency: '$', taxRate: '14', loyaltyPerUnit: '10', receiptFooter: '' });
  const [version, setVersion] = useState('');
  useEffect(() => {
    setS({ storeName: settings.storeName, storeAddress: settings.storeAddress, storePhone: settings.storePhone, currency: settings.currency, taxRate: String(settings.taxRate), loyaltyPerUnit: String(settings.loyaltyPerUnit), receiptFooter: settings.receiptFooter });
  }, [settings]);
  useEffect(() => { void call<{ version: string }>('app:info').then((r) => setVersion(r.version)); }, []);
  const k = (key: keyof typeof s) => ({ value: s[key], onChange: (e: { target: { value: string } }) => setS({ ...s, [key]: e.target.value }) });
  const saveStore = async () => {
    try { await pos('settings.saveStore', s); await reload(); toast.push(L.saved, 'success'); } catch (e) { toast.push((e as Error).message, 'error'); }
  };
  const clear = async (scope: 'transactions' | 'all') => {
    if (!confirm(L.clearConfirm)) return;
    try { await pos('maintenance.clearData', { scope }); await reload(); await refreshLow(); toast.push(L.cleared, 'success'); } catch (e) { toast.push((e as Error).message, 'error'); }
  };
  const backup = async () => {
    try { const p = await call<string | null>('backup:create'); if (p) toast.push(t('settings.backupDone', { path: p }), 'success'); }
    catch (e) { toast.push((e as Error).message, 'error'); }
  };
  const restore = async () => {
    if (!confirm(t('settings.restoreConfirm'))) return;
    try { const p = await call<string | null>('backup:restore'); if (p) { toast.push(t('settings.restoreDone'), 'success'); await logout(); } }
    catch (e) { toast.push((e as Error).message, 'error'); }
  };
  return (
    <>
      <div className="page-head"><h1>{t('settings.title')}</h1></div>
      <div className="grid-2">
        {hasRole('admin', 'manager') && (
          <div className="card">
            <h3>{L.store}</h3>
            <TextInput label={L.name} {...k('storeName')} />
            <TextInput label={L.address} {...k('storeAddress')} />
            <TextInput label={L.phone} {...k('storePhone')} />
            <div className="form-grid">
              <TextInput label={L.currency} {...k('currency')} maxLength={6} />
              <TextInput label={L.tax} type="number" min="0" max="100" step="0.01" {...k('taxRate')} />
            </div>
            <TextInput label={L.loyalty} type="number" min="1" {...k('loyaltyPerUnit')} />
            <TextInput label={L.footer} {...k('receiptFooter')} />
            <button className="btn primary" onClick={() => void saveStore()}>{t('common.save')}</button>
          </div>
        )}
        <div className="card">
          <h3>{t('settings.language')} / {t('settings.theme')}</h3>
          <SelectInput label={t('settings.language')} value={lang} onChange={(e) => setLang(e.target.value as Lang)} options={languages.map((l) => ({ value: l.code, label: l.label }))} />
          <SelectInput label={t('settings.theme')} value={mode} onChange={(e) => setMode(e.target.value as ThemeMode)}
            options={[{ value: 'light', label: t('settings.light') }, { value: 'dark', label: t('settings.dark') }, { value: 'system', label: t('settings.system') }]} />
          <p>{t('settings.version')}: {version}</p>
        </div>
        {hasRole('admin') && (
          <div className="card">
            <h3>{t('settings.backup')}</h3>
            <p className="hint">{t('settings.backupHelp')}</p>
            <div className="row-gap">
              <button className="btn primary" onClick={() => void backup()}>{t('settings.backupNow')}</button>
              <button className="btn danger" onClick={() => void restore()}>{t('settings.restore')}</button>
            </div>
          </div>
        )}
        {hasRole('admin') && (
          <div className="card">
            <h3>{L.data}</h3>
            <p className="hint">{L.dataHelp}</p>
            <div className="row-gap">
              <button className="btn danger" onClick={() => void clear('transactions')}>{L.clearTx}</button>
              <button className="btn danger" onClick={() => void clear('all')}>{L.clearAll}</button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
