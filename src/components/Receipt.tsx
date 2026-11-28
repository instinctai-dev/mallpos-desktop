import { useI18n } from '../i18n';
import { useStore } from '../lib/store';
import { fmtDateTime } from '../lib/num';
import { call } from '../lib/api';
import type { ReceiptData } from '../../shared/types';
import type { Sale } from '../lib/pos';

export const payLabel = (m: string, t: (k: never) => string) => t((m === 'cash' ? 'pay.cash' : m === 'card' ? 'pay.card' : 'pay.wallet') as never);

/** Builds the 80 mm printable receipt for the main process from a saved sale. */
export function useReceiptPrinter() {
  const { t, locale, dir } = useI18n();
  const { settings, money } = useStore();
  return async (s: Sale, silent = false) => {
    const data: ReceiptData = {
      title: settings.storeName,
      subtitle: [settings.storeAddress, settings.storePhone].filter(Boolean).join(' | '),
      meta: [`${t('receipt.no')} #${s.number}`, fmtDateTime(s.created_at, locale), `${t('receipt.cashier')}: ${s.cashier ?? '-'}`],
      lines: (s.items ?? []).map((i) => ({ label: i.name, qty: i.qty, price: i.price })),
      rows: [
        { label: t('cart.subtotal'), value: money(s.subtotal) },
        ...(s.discount > 0 ? [{ label: t('cart.discount'), value: '-' + money(s.discount) }] : []),
        { label: `${t('cart.tax')} (${s.tax_rate}%)`, value: money(s.tax) },
        { label: t('receipt.paidBy', { m: payLabel(s.payment_method, t as never) }), value: money(s.paid) },
        ...(s.change_due > 0 ? [{ label: t('receipt.change'), value: money(s.change_due) }] : [])
      ],
      total: s.total, totalLabel: t('cart.total'), currency: settings.currency, footer: settings.receiptFooter, rtl: dir === 'rtl'
    };
    // Currency symbol precedes the amount on screen; the printed receipt uses "amount symbol" from the template.
    return call<boolean>('print:receipt', { ...data, silent });
  };
}

export function ReceiptView({ sale }: { sale: Sale }) {
  const { t, locale } = useI18n();
  const { settings, money } = useStore();
  return (
    <div className="receipt">
      <h4>{settings.storeName}</h4>
      {settings.storeAddress && <div className="c">{settings.storeAddress}</div>}
      {settings.storePhone && <div className="c">{settings.storePhone}</div>}
      <div className="c">{t('receipt.no')} #{sale.number}</div>
      <div className="c">{fmtDateTime(sale.created_at, locale)}</div>
      <div className="c">{t('receipt.cashier')}: {sale.cashier ?? '-'}</div>
      <table><tbody>
        {(sale.items ?? []).map((i) => (<tr key={i.id}><td>{i.name} x{i.qty}</td><td className="n">{money(i.price * i.qty)}</td></tr>))}
        <tr><td>{t('cart.subtotal')}</td><td className="n">{money(sale.subtotal)}</td></tr>
        {sale.discount > 0 && <tr><td>{t('cart.discount')}</td><td className="n">-{money(sale.discount)}</td></tr>}
        <tr><td>{t('cart.tax')} ({sale.tax_rate}%)</td><td className="n">{money(sale.tax)}</td></tr>
        <tr className="t"><td className="t">{t('cart.total')}</td><td className="n t">{money(sale.total)}</td></tr>
        <tr><td>{t('receipt.paidBy', { m: payLabel(sale.payment_method, t as never) })}</td><td className="n">{money(sale.paid)}</td></tr>
        {sale.change_due > 0 && <tr><td>{t('receipt.change')}</td><td className="n">{money(sale.change_due)}</td></tr>}
      </tbody></table>
      <div className="c">{settings.receiptFooter}</div>
    </div>
  );
}
