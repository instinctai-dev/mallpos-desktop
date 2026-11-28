import { useEffect, useRef, useState } from 'react';
import { useI18n, useStrings } from '../i18n';
import { useAuth } from '../lib/auth';
import { useStore } from '../lib/store';
import { pos, posList, type Category, type Product } from '../lib/pos';
import { Badge, DataTable, ExportButton, Modal, SelectInput, TextInput, useToast, type Column } from '../ui';
import { CategoryIcon } from '../components/Icons';
import { Thumb } from '../components/ProductTile';

const dict = {
  en: { title: 'Products', newP: 'New product', editP: 'Edit product', cats: 'Categories', name: 'Name', sku: 'SKU', barcode: 'Barcode', category: 'Category', price: 'Price', cost: 'Cost',
    stock: 'Stock', min: 'Min. stock', emoji: 'Icon (emoji)', image: 'Image', pickImage: 'Choose image', removeImage: 'Remove image', none: 'No category', all: 'All categories', stockAll: 'All stock levels',
    low: 'Low stock', out: 'Out of stock', imageBig: 'Image must be under 1 MB', saved: 'Product saved', archived: 'Product has sales history, so it was archived instead of deleted', deleted: 'Product deleted',
    confirmDel: 'Delete this product?', catName: 'Category name', catIcon: 'Icon', addCat: 'Add category', catDel: 'Delete category? Its products stay but become uncategorized.', import: 'Import', imported: 'Imported {n} products',
    importHint: 'CSV/JSON columns: sku, barcode, name, category, price, cost, stock, min_stock', margin: 'Margin', exportTitle: 'Products', generate: 'Generate' },
  ar: { title: 'المنتجات', newP: 'منتج جديد', editP: 'تعديل المنتج', cats: 'الأقسام', name: 'الاسم', sku: 'الكود', barcode: 'الباركود', category: 'القسم', price: 'السعر', cost: 'التكلفة',
    stock: 'المخزون', min: 'حد الطلب', emoji: 'أيقونة (إيموجي)', image: 'الصورة', pickImage: 'اختيار صورة', removeImage: 'حذف الصورة', none: 'بدون قسم', all: 'كل الأقسام', stockAll: 'كل مستويات المخزون',
    low: 'مخزون قليل', out: 'نفد', imageBig: 'يجب أن تكون الصورة أقل من 1 ميجابايت', saved: 'تم حفظ المنتج', archived: 'للمنتج مبيعات سابقة فتمت أرشفته بدل حذفه', deleted: 'تم حذف المنتج',
    confirmDel: 'حذف هذا المنتج؟', catName: 'اسم القسم', catIcon: 'الأيقونة', addCat: 'إضافة قسم', catDel: 'حذف القسم؟ ستبقى منتجاته بدون قسم.', import: 'استيراد', imported: 'تم استيراد {n} منتج',
    importHint: 'أعمدة CSV/JSON: sku, barcode, name, category, price, cost, stock, min_stock', margin: 'الهامش', exportTitle: 'المنتجات', generate: 'توليد' }
};
const ICONS = ['shirt', 'shoe', 'bag', 'hat', 'phone', 'home', 'lotus', 'ball', 'box'];
type Form = { id?: number; name: string; sku: string; barcode: string; category_id: string; price: string; cost: string; stock: string; min_stock: string; emoji: string; image: string; active: number };
const blank: Form = { name: '', sku: '', barcode: '', category_id: '', price: '', cost: '0', stock: '0', min_stock: '5', emoji: '', image: '', active: 1 };

export default function Products() {
  const L = useStrings(dict);
  const { t } = useI18n();
  const { hasRole } = useAuth();
  const { money } = useStore();
  const toast = useToast();
  const manage = hasRole('admin', 'manager');
  const [cats, setCats] = useState<Category[]>([]);
  const [cat, setCat] = useState('');
  const [stockF, setStockF] = useState('');
  const [reload, setReload] = useState(0);
  const [form, setForm] = useState<Form | null>(null);
  const [err, setErr] = useState('');
  const [catsOpen, setCatsOpen] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const loadCats = () => pos<Category[]>('categories.list').then(setCats);
  useEffect(() => { void loadCats(); }, []);

  const set = (k: keyof Form, v: string) => setForm((f) => (f ? { ...f, [k]: v } : f));
  const edit = (p?: Product) => {
    setErr('');
    setForm(p ? { id: p.id, name: p.name, sku: p.sku, barcode: p.barcode ?? '', category_id: p.category_id ? String(p.category_id) : '', price: String(p.price), cost: String(p.cost), stock: String(p.stock), min_stock: String(p.min_stock), emoji: p.emoji ?? '', image: p.image ?? '', active: p.active } : { ...blank, sku: 'SKU-' + String(Date.now()).slice(-6) });
  };
  const save = async () => {
    if (!form) return;
    try {
      await pos('products.save', { ...form, category_id: form.category_id ? Number(form.category_id) : null });
      toast.push(L.saved, 'success'); setForm(null); setReload((n) => n + 1); void loadCats();
    } catch (e) { setErr((e as Error).message); }
  };
  const remove = async (p: Product) => {
    if (!confirm(L.confirmDel)) return;
    try {
      const r = await pos<{ archived?: boolean }>('products.remove', p.id);
      toast.push(r.archived ? L.archived : L.deleted, 'success'); setReload((n) => n + 1);
    } catch (e) { toast.push((e as Error).message, 'error'); }
  };
  const pickImage = (f: File | undefined) => {
    if (!f) return;
    if (f.size > 1_000_000) { toast.push(L.imageBig, 'error'); return; }
    const r = new FileReader();
    r.onload = () => set('image', String(r.result));
    r.readAsDataURL(f);
  };
  const importFile = useRef<HTMLInputElement>(null);
  const doImport = async (f: File | undefined) => {
    if (!f) return;
    try {
      const text = await f.text();
      let rows: Record<string, unknown>[];
      if (f.name.toLowerCase().endsWith('.json')) rows = JSON.parse(text);
      else {
        const lines = text.split(/\r?\n/).filter((l) => l.trim());
        const head = lines[0].split(',').map((h) => h.trim().toLowerCase());
        rows = lines.slice(1).map((l) => { const c = l.split(',').map((x) => x.trim().replace(/^"|"$/g, '')); return Object.fromEntries(head.map((h, i) => [h, c[i] ?? ''])); });
      }
      const r = await pos<{ imported: number }>('products.import', rows);
      toast.push(L.imported.replace('{n}', String(r.imported)), 'success'); setReload((n) => n + 1); void loadCats();
    } catch (e) { toast.push((e as Error).message, 'error'); }
    if (importFile.current) importFile.current.value = '';
  };
  const columns: Column<Product>[] = [
    { key: 'name', header: L.name, sortable: true, render: (r) => <span><span className="thumb-sm">{r.image ? <img src={r.image} alt="" /> : r.emoji || '📦'}</span>{r.name}{r.active ? '' : ' (archived)'}</span> },
    { key: 'sku', header: L.sku, sortable: true },
    { key: 'barcode', header: L.barcode, render: (r) => r.barcode ?? '-' },
    { key: 'category', header: L.category, sortable: true, render: (r) => r.category ?? '-' },
    { key: 'price', header: L.price, sortable: true, render: (r) => money(r.price) },
    { key: 'cost', header: L.cost, sortable: true, render: (r) => money(r.cost) },
    { key: 'stock', header: L.stock, sortable: true, render: (r) => <Badge tone={r.stock === 0 ? 'danger' : r.stock <= r.min_stock ? 'warning' : 'success'}>{r.stock}</Badge> }
  ];
  const getExport = async () => ({
    title: L.exportTitle,
    columns: [['sku', L.sku], ['barcode', L.barcode], ['name', L.name], ['category', L.category], ['price', L.price], ['cost', L.cost], ['stock', L.stock], ['min_stock', L.min]].map(([key, label]) => ({ key, label })),
    rows: await pos<Record<string, unknown>[]>('export.rows', 'products')
  });

  return (
    <>
      <div className="page-head">
        <h1>{L.title}</h1>
        <div className="toolbar">
          <select className="select" style={{ width: 'auto' }} value={cat} onChange={(e) => setCat(e.target.value)}><option value="">{L.all}</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <select className="select" style={{ width: 'auto' }} value={stockF} onChange={(e) => setStockF(e.target.value)}><option value="">{L.stockAll}</option><option value="low">{L.low}</option><option value="out">{L.out}</option></select>
          <ExportButton getData={getExport} />
          {manage && <button className="btn" title={L.importHint} onClick={() => importFile.current?.click()}>⬆ {L.import}</button>}
          <input ref={importFile} type="file" accept=".csv,.json" hidden onChange={(e) => void doImport(e.target.files?.[0])} />
          {manage && <button className="btn" onClick={() => setCatsOpen(true)}>{L.cats}</button>}
          {manage && <button className="btn primary" onClick={() => edit()}>+ {L.newP}</button>}
        </div>
      </div>
      <DataTable<Product> columns={columns} fetch={posList<Product>('products.list')} reloadKey={reload} filters={{ category_id: cat, stock: stockF }}
        rowActions={manage ? (r) => (<div className="row-gap" style={{ justifyContent: 'flex-end' }}>
          <button className="btn sm" onClick={() => edit(r)}>{t('common.edit')}</button>
          <button className="btn sm danger" onClick={() => void remove(r)}>{t('common.delete')}</button></div>) : undefined} />
      {form && (
        <Modal title={form.id ? L.editP : L.newP} onClose={() => setForm(null)}
          footer={<><button className="btn" onClick={() => setForm(null)}>{t('common.cancel')}</button><button className="btn primary" onClick={() => void save()}>{t('common.save')}</button></>}>
          <TextInput label={L.name} value={form.name} onChange={(e) => set('name', e.target.value)} autoFocus />
          <div className="form-grid">
            <TextInput label={L.sku} value={form.sku} onChange={(e) => set('sku', e.target.value)} />
            <TextInput label={L.barcode} value={form.barcode} onChange={(e) => set('barcode', e.target.value)} />
            <SelectInput label={L.category} value={form.category_id} onChange={(e) => set('category_id', e.target.value)} options={[{ value: '', label: L.none }, ...cats.map((c) => ({ value: String(c.id), label: c.name }))]} />
            <TextInput label={L.emoji} value={form.emoji} maxLength={4} onChange={(e) => set('emoji', e.target.value)} />
            <TextInput label={L.price} type="number" min="0" step="0.01" value={form.price} onChange={(e) => set('price', e.target.value)} />
            <TextInput label={L.cost} type="number" min="0" step="0.01" value={form.cost} onChange={(e) => set('cost', e.target.value)} />
            <TextInput label={L.stock} type="number" min="0" step="1" value={form.stock} onChange={(e) => set('stock', e.target.value)} />
            <TextInput label={L.min} type="number" min="0" step="1" value={form.min_stock} onChange={(e) => set('min_stock', e.target.value)} />
          </div>
          <div className="field"><label>{L.image}</label>
            <div className="row-gap"><Thumb p={{ image: form.image || null, emoji: form.emoji || null }} cls="thumb-sm" />
              <button className="btn sm" onClick={() => file.current?.click()}>{L.pickImage}</button>
              {form.image && <button className="btn sm" onClick={() => set('image', '')}>{L.removeImage}</button>}
              <input ref={file} type="file" accept="image/*" hidden onChange={(e) => pickImage(e.target.files?.[0])} /></div></div>
          {Number(form.price) > 0 && <p className="hint">{L.margin}: {Math.round(((Number(form.price) - Number(form.cost)) / Number(form.price)) * 100)}%</p>}
          {err && <p style={{ color: 'var(--danger)' }}>{err}</p>}
        </Modal>
      )}
      {catsOpen && <CategoriesModal L={L} cats={cats} onClose={() => { setCatsOpen(false); void loadCats(); setReload((n) => n + 1); }} reloadCats={loadCats} />}
    </>
  );
}

function CategoriesModal({ L, cats, onClose, reloadCats }: { L: Record<keyof typeof dict.en, string>; cats: Category[]; onClose: () => void; reloadCats: () => Promise<void> }) {
  const { t } = useI18n();
  const toast = useToast();
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('box');
  const add = async () => {
    try { await pos('categories.save', { name, icon }); setName(''); await reloadCats(); } catch (e) { toast.push((e as Error).message, 'error'); }
  };
  const del = async (c: Category) => { if (!confirm(L.catDel)) return; try { await pos('categories.remove', c.id); await reloadCats(); } catch (e) { toast.push((e as Error).message, 'error'); } };
  return (
    <Modal title={L.cats} onClose={onClose} footer={<button className="btn primary" onClick={onClose}>{t('common.save')}</button>}>
      {cats.map((c) => (<div key={c.id} className="row-gap" style={{ justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
        <span className="row-gap"><CategoryIcon name={c.icon} size={20} /> {c.name} <span className="muted-inline">({c.product_count})</span></span>
        <button className="btn sm danger" onClick={() => void del(c)}>{t('common.delete')}</button></div>))}
      <div className="row-gap" style={{ marginTop: 14 }}>
        <input className="input" style={{ flex: 1 }} placeholder={L.catName} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void add()} />
        <select className="select" style={{ width: 'auto' }} value={icon} onChange={(e) => setIcon(e.target.value)} aria-label={L.catIcon}>{ICONS.map((i) => <option key={i} value={i}>{i}</option>)}</select>
        <button className="btn primary" onClick={() => void add()}>{L.addCat}</button>
      </div>
    </Modal>
  );
}
