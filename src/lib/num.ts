export const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
/** Date + time for tables, e.g. "28 Nov 2026, 4:36 PM". */
export const fmtDateTime = (iso: string, locale: string) => {
  const d = new Date(iso.includes('T') ? iso : iso.replace(' ', 'T') + 'Z');
  return isNaN(d.getTime()) ? iso : d.toLocaleString(locale, { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
};
export const fmtTime = (iso: string, locale: string) => {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? iso : d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
};
/** Local start of day as ISO, offset by `days`. */
export const dayStartIso = (days = 0) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + days); return d.toISOString(); };
