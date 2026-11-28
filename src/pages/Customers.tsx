import { useRef, useState } from 'react';
import { useI18n, useStrings } from '../i18n';
import { useAuth } from '../lib/auth';
import { useStore } from '../lib/store';
import { fmtDateTime } from '../lib/num';
import { pos, posList, type Customer } from '../lib/pos';
import {
  Badge,
  DataTable,
  ExportButton,
  Modal,
  TextArea,
  TextInput,
  useToast,
  type Column,
} from '../ui';

const STRINGS = {
  en: {
    title: 'Customers',
    newCustomer: '+ New customer',
    colName: 'Name',
    colPhone: 'Phone',
    colEmail: 'Email',
    colPoints: 'Points',
    colDiscount: 'Discount',
    colOrders: 'Orders',
    colSpent: 'Spent',
    colCreated: 'Created',
    view: 'View',
    edit: 'Edit',
    delete: 'Delete',
    details: 'Customer details',
    purchases: 'Last purchases',
    number: 'Number',
    date: 'Date',
    total: 'Total',
    status: 'Status',
    noPurchases: 'No purchases yet',
    name: 'Name',
    phone: 'Phone',
    email: 'Email',
    discountPct: 'Discount %',
    notes: 'Notes',
    save: 'Save',
    cancel: 'Cancel',
    close: 'Close',
    deleteConfirm: 'Delete this customer?',
    nameRequired: 'Name is required',
    saved: 'Customer saved',
    deleted: 'Customer deleted',
    failed: 'Something went wrong',
    stPaid: 'Paid',
    stPending: 'Pending',
    stCompleted: 'Completed',
    stRefunded: 'Refunded',
    stCancelled: 'Cancelled',
    stVoid: 'Void',
  },
  ar: {
    title: 'العملاء',
    newCustomer: '+ عميل جديد',
    colName: 'الاسم',
    colPhone: 'الهاتف',
    colEmail: 'البريد الإلكتروني',
    colPoints: 'النقاط',
    colDiscount: 'الخصم',
    colOrders: 'الطلبات',
    colSpent: 'المنفق',
    colCreated: 'تاريخ الإنشاء',
    view: 'عرض',
    edit: 'تعديل',
    delete: 'حذف',
    details: 'تفاصيل العميل',
    purchases: 'آخر المشتريات',
    number: 'الرقم',
    date: 'التاريخ',
    total: 'الإجمالي',
    status: 'الحالة',
    noPurchases: 'لا توجد مشتريات بعد',
    name: 'الاسم',
    phone: 'الهاتف',
    email: 'البريد الإلكتروني',
    discountPct: 'نسبة الخصم %',
    notes: 'ملاحظات',
    save: 'حفظ',
    cancel: 'إلغاء',
    close: 'إغلاق',
    deleteConfirm: 'هل تريد حذف هذا العميل؟',
    nameRequired: 'الاسم مطلوب',
    saved: 'تم حفظ العميل',
    deleted: 'تم حذف العميل',
    failed: 'حدث خطأ ما',
    stPaid: 'مدفوع',
    stPending: 'قيد الانتظار',
    stCompleted: 'مكتمل',
    stRefunded: 'مسترد',
    stCancelled: 'ملغى',
    stVoid: 'باطل',
  },
};

type CustomerId = Customer['id'];
type Sale = {
  id: CustomerId;
  number: string;
  created_at: string;
  total: number;
  payment_method: string;
  status: string;
};
type CustomerDetail = Customer & { sales: Sale[] };
type FormState = {
  name: string;
  phone: string;
  email: string;
  discount_pct: string;
  notes: string;
};
type Editing = { id?: CustomerId; form: FormState };

function statusTone(status: string): 'success' | 'warning' | 'danger' | 'info' | 'neutral' {
  const value = status.toLowerCase();
  if (value === 'paid' || value === 'completed') return 'success';
  if (value === 'pending') return 'warning';
  if (value === 'refunded') return 'info';
  if (value === 'cancelled' || value === 'canceled' || value === 'void') return 'danger';
  return 'neutral';
}

export default function Customers() {
  const { locale } = useI18n();
  const s = useStrings(STRINGS);
  const { hasRole } = useAuth();
  const { money } = useStore();
  const toast = useToast();
  const fetchRef = useRef(posList<Customer>('customers.list'));

  const [reload, setReload] = useState(0);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [nameError, setNameError] = useState('');
  const [viewing, setViewing] = useState<CustomerDetail | null>(null);

  const canDelete = hasRole('admin', 'manager');
  const errText = (e: unknown): string => (e instanceof Error ? e.message : s.failed);
  const dateOnly = (iso: string): string => fmtDateTime(iso, locale).split(' ')[0];

  const statusLabel = (status: string): string => {
    const value = status.toLowerCase();
    if (value === 'paid') return s.stPaid;
    if (value === 'pending') return s.stPending;
    if (value === 'completed') return s.stCompleted;
    if (value === 'refunded') return s.stRefunded;
    if (value === 'cancelled' || value === 'canceled') return s.stCancelled;
    if (value === 'void') return s.stVoid;
    return status;
  };

  const openNew = () => {
    setNameError('');
    setFormError('');
    setEditing({ form: { name: '', phone: '', email: '', discount_pct: '', notes: '' } });
  };

  const openEdit = (customer: Customer) => {
    setNameError('');
    setFormError('');
    setEditing({
      id: customer.id,
      form: {
        name: customer.name,
        phone: customer.phone ?? '',
        email: customer.email ?? '',
        discount_pct: customer.discount_pct ? String(customer.discount_pct) : '',
        notes: customer.notes ?? '',
      },
    });
  };

  const patch = (part: Partial<FormState>) =>
    setEditing((prev) => (prev ? { ...prev, form: { ...prev.form, ...part } } : prev));

  const view = async (customer: Customer) => {
    try {
      setViewing(await pos<CustomerDetail>('customers.get', customer.id));
    } catch (e) {
      toast.push(errText(e), 'error');
    }
  };

  const save = async () => {
    if (!editing) return;
    const name = editing.form.name.trim();
    if (!name) {
      setNameError(s.nameRequired);
      return;
    }
    setNameError('');
    setFormError('');
    setSaving(true);
    try {
      await pos('customers.save', {
        id: editing.id,
        name,
        phone: editing.form.phone.trim() || null,
        email: editing.form.email.trim() || null,
        discount_pct: Number(editing.form.discount_pct) || 0,
        notes: editing.form.notes.trim() || null,
      });
      toast.push(s.saved, 'success');
      setEditing(null);
      setReload((r) => r + 1);
    } catch (e) {
      setFormError(errText(e));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: CustomerId) => {
    if (!confirm(s.deleteConfirm)) return;
    try {
      await pos('customers.remove', id);
      toast.push(s.deleted, 'success');
      setReload((r) => r + 1);
    } catch (e) {
      toast.push(errText(e), 'error');
    }
  };

  const exportData = async () => {
    const rows = await pos<Record<string, unknown>[]>('export.rows', 'customers');
    return {
      title: s.title,
      columns: [
        { key: 'name', label: s.colName },
        { key: 'phone', label: s.colPhone },
        { key: 'email', label: s.colEmail },
        { key: 'points', label: s.colPoints },
        { key: 'discount_pct', label: s.colDiscount },
        { key: 'orders', label: s.colOrders },
        { key: 'spent', label: s.colSpent },
        { key: 'created_at', label: s.colCreated },
      ],
      rows,
    };
  };

  const columns: Column<Customer>[] = [
    { key: 'name', header: s.colName, sortable: true },
    { key: 'phone', header: s.colPhone, render: (row) => row.phone || '-' },
    { key: 'email', header: s.colEmail, render: (row) => row.email || '-' },
    {
      key: 'points',
      header: s.colPoints,
      sortable: true,
      render: (row) => <Badge tone="primary">{row.points}</Badge>,
    },
    {
      key: 'discount_pct',
      header: s.colDiscount,
      render: (row) => (row.discount_pct ? `${row.discount_pct}%` : '-'),
    },
    { key: 'orders', header: s.colOrders, sortable: true, render: (row) => row.orders ?? 0 },
    { key: 'spent', header: s.colSpent, sortable: true, render: (row) => money(row.spent ?? 0) },
    { key: 'created_at', header: s.colCreated, render: (row) => dateOnly(row.created_at) },
  ];

  return (
    <div>
      <div className="page-head">
        <h1>{s.title}</h1>
        <div className="toolbar">
          <ExportButton getData={exportData} />
          <button className="btn primary" onClick={openNew}>
            {s.newCustomer}
          </button>
        </div>
      </div>

      <DataTable<Customer>
        columns={columns}
        fetch={fetchRef.current}
        reloadKey={reload}
        rowActions={(row) => (
          <div className="toolbar">
            <button className="btn sm" onClick={() => view(row)}>
              {s.view}
            </button>
            <button className="btn sm" onClick={() => openEdit(row)}>
              {s.edit}
            </button>
            {canDelete && (
              <button className="btn danger sm" onClick={() => remove(row.id)}>
                {s.delete}
              </button>
            )}
          </div>
        )}
      />

      {editing && (
        <Modal
          title={editing.id !== undefined ? s.edit : s.newCustomer}
          onClose={() => setEditing(null)}
          footer={
            <>
              <button className="btn" onClick={() => setEditing(null)} disabled={saving}>
                {s.cancel}
              </button>
              <button className="btn primary" onClick={save} disabled={saving}>
                {s.save}
              </button>
            </>
          }
        >
          <div className="row-gap">
            <TextInput
              label={s.name}
              value={editing.form.name}
              error={nameError || undefined}
              onChange={(e) => patch({ name: e.target.value })}
            />
            <TextInput
              label={s.phone}
              value={editing.form.phone}
              onChange={(e) => patch({ phone: e.target.value })}
            />
            <TextInput
              label={s.email}
              type="email"
              value={editing.form.email}
              onChange={(e) => patch({ email: e.target.value })}
            />
            <TextInput
              label={s.discountPct}
              type="number"
              min={0}
              max={100}
              value={editing.form.discount_pct}
              onChange={(e) => patch({ discount_pct: e.target.value })}
            />
            <TextArea
              label={s.notes}
              value={editing.form.notes}
              onChange={(e) => patch({ notes: e.target.value })}
            />
            {formError && (
              <div className="hint" role="alert">
                {formError}
              </div>
            )}
          </div>
        </Modal>
      )}

      {viewing && (
        <Modal
          title={s.details}
          onClose={() => setViewing(null)}
          footer={
            <button className="btn" onClick={() => setViewing(null)}>
              {s.close}
            </button>
          }
        >
          <div className="row-gap">
            <div>
              <strong>{viewing.name}</strong>
            </div>
            <div>
              {s.phone}: {viewing.phone || '-'}
            </div>
            <div>
              {s.email}: {viewing.email || '-'}
            </div>
            <div>
              {s.colPoints}: <Badge tone="primary">{viewing.points}</Badge>
            </div>
            <div>
              {s.colDiscount}: {viewing.discount_pct ? `${viewing.discount_pct}%` : '-'}
            </div>
            {viewing.notes && (
              <div>
                {s.notes}: {viewing.notes}
              </div>
            )}
            <h3>{s.purchases}</h3>
            {viewing.sales.length === 0 ? (
              <div className="hint">{s.noPurchases}</div>
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th>{s.number}</th>
                    <th>{s.date}</th>
                    <th>{s.total}</th>
                    <th>{s.status}</th>
                  </tr>
                </thead>
                <tbody>
                  {viewing.sales.map((sale) => (
                    <tr key={sale.id}>
                      <td>{sale.number}</td>
                      <td>{dateOnly(sale.created_at)}</td>
                      <td>{money(sale.total)}</td>
                      <td>
                        <Badge tone={statusTone(sale.status)}>{statusLabel(sale.status)}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
