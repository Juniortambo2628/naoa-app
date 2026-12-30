import { useEffect, useMemo, useState } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  AlertTriangle, BarChart2, CalendarClock, CheckCircle2, Info, ListChecks, Maximize2, Pencil, PieChart, Plus, Receipt,
  FileUp, Save, Target, Trash2, Wallet,
} from 'lucide-react';
import { useBudget } from '../../hooks/useApiHooks';
import { useAddressView } from '../../hooks/useAddressSearch';
import { budgetService, documentService } from '../../services/api';
import { Button, Meter } from '@okjt/ui';
import { AdminPageHero, AdminSummaryCards, AdminModal, EmptyState, QueryError, AdminInput, AdminSelect, AdminTextarea, StkPrompt, useAdminAction, useRowSelection, useSearch } from '@okjt/dashboard';
import { useQueryClient } from '@tanstack/react-query';
import { BUDGET_CATEGORIES, PAYMENT_METHODS, categoryLabel, formatMoney, monthLabel, shortMoney } from '../../config/budget';
import Page, { Block, PickRow } from '../../components/admin/Page';
import DocumentInbox from '../../components/admin/documents/DocumentInbox';
import BudgetAlerts from '../../components/admin/documents/BudgetAlerts';
import { formatDay } from '@okjt/ui/helpers';

const VIEWS = [
  { id: 'overview', label: 'Overview', icon: BarChart2, description: 'What to know, and where you stand' },
  { id: 'spending', label: 'Where it goes', icon: PieChart, description: 'By category and over time' },
  { id: 'items', label: 'Budget lines', icon: ListChecks, description: 'Every cost, by category' },
  { id: 'payments', label: 'Payments', icon: Receipt, description: 'Paid, due and overdue' },
  { id: 'documents', label: 'Bills & receipts', icon: FileUp, description: 'Upload and check vendors’ paperwork' },
];

const TONES = {
  warning: { icon: AlertTriangle, color: 'text-amber-600' },
  good: { icon: CheckCircle2, color: 'text-positive' },
  info: { icon: Info, color: 'text-accent' },
};

// The charts' words, lines and tooltips follow the dashboard's light or dark look.
const AXIS = { stroke: 'var(--color-tone-500)', fontSize: 12 };
const GRID = 'var(--okjt-glass-line)';
const TOOLTIP = {
  contentStyle: { borderRadius: 12, border: '1px solid var(--okjt-glass-line)', background: 'var(--okjt-glass-solid)', color: 'var(--color-ink)' },
  itemStyle: { color: 'var(--color-ink)' },
  labelStyle: { color: 'var(--color-tone-500)' },
};

const today = () => new Date().toISOString().slice(0, 10);

/** "4 Oct 2026" from "2026-10-04". */

/**
 * Budget & spending: the total, every budget line with its estimate, agreed
 * price and payments, and the insights and charts drawn from them.
 */
export default function AdminBudget() {
  const { data, isLoading, isError, error, refetch } = useBudget();
  const { searchQuery } = useSearch();
  const [view, setView] = useState('overview');
  useAddressView(['items'], setView);
  const [editing, setEditing] = useState(null); // null | 'new' | item
  const [paying, setPaying] = useState(null); // item
  const [settingTotal, setSettingTotal] = useState(false);
  const [details, setDetails] = useState(null); // the id of the line whose dialog is open
  const [doc, setDoc] = useState(null); // the picked bill or receipt
  const [openDoc, setOpenDoc] = useState(null);

  const invalidate = [['budget']];
  const saveItem = useAdminAction((id, values) => (id ? budgetService.updateItem(id, values) : budgetService.createItem(values)), {
    key: () => 'item', success: 'Budget line saved', error: 'Could not save the budget line.', invalidate, rethrow: true,
  });
  const deleteItem = useAdminAction((id) => budgetService.deleteItem(id), {
    confirm: 'Delete this budget line and its payments?', success: 'Budget line deleted', invalidate,
  });
  const addPayment = useAdminAction((itemId, values) => budgetService.addPayment(itemId, values), {
    key: () => 'payment', success: 'Payment recorded', error: 'Could not record the payment.', invalidate, rethrow: true,
  });
  const sendStkPush = useAdminAction((itemId, values) => budgetService.sendStkPush(itemId, values), {
    key: () => 'stk', success: 'Prompt sent', error: 'Could not send the M-Pesa prompt.', rethrow: true,
  });
  const deletePayment = useAdminAction((id) => budgetService.deletePayment(id), {
    confirm: 'Remove this payment?', success: 'Payment removed', invalidate,
  });
  const saveTotal = useAdminAction((values) => budgetService.update(values), {
    key: () => 'total', success: 'Budget saved', invalidate, rethrow: true,
  });

  const removeDocument = useAdminAction((id) => documentService.remove(id), {
    confirm: 'Remove this document?', success: 'Removed', invalidate: [['documents'], ['budget'], ['tasks']], onSuccess: () => setDoc(null),
  });

  // What's picked puts its actions on the bar: a budget line, a payment or a document.
  const linePick = useRowSelection(view === 'items' ? data?.items || [] : [], (item) => ({
    label: item.name,
    actions: [
      { id: 'pay', label: 'Record a payment', icon: Plus, variant: 'secondary', onClick: () => setPaying(item) },
      { id: 'edit', label: 'Edit', icon: Pencil, onClick: () => setEditing(item) },
      { id: 'details', label: 'Details', icon: Maximize2, readOnly: true, onClick: () => setDetails(item.id) },
      { id: 'delete', label: 'Delete', icon: Trash2, variant: 'danger', action: deleteItem, args: [item.id] },
    ],
  }));
  const paymentPick = useRowSelection(view === 'payments' ? (data?.items || []).flatMap((i) => i.payments) : [], (p) => ({
    label: `${formatMoney(p.amount, data.currency)}, ${formatDay(p.paid_on)}`,
    actions: [{ id: 'remove-payment', label: 'Remove payment', icon: Trash2, variant: 'danger', action: deletePayment, args: [p.id] }],
  }));
  const documentSelection = view === 'documents' && doc ? {
    label: doc.name,
    onClear: () => setDoc(null),
    actions: [
      { id: 'check', label: 'Open it', icon: Maximize2, variant: 'secondary', readOnly: true, onClick: () => setOpenDoc(doc.id) },
      { id: 'remove-document', label: 'Remove', icon: Trash2, variant: 'danger', action: removeDocument, args: [doc.id], hidden: doc.confirmed },
    ],
  } : null;

  if (isLoading) return <EmptyState loading />;
  if (isError && !data) return <div className="pt-8"><QueryError what="your budget" error={error} onRetry={refetch} /></div>;

  const { currency, items, summary, conflicts, credits } = data;
  const { totals } = summary;
  const money = (n) => formatMoney(n, currency);

  const short = (n) => shortMoney(n, currency);
  const paidSoFar = summary.monthly.map((m) => m.cumulative);
  const since = summary.monthly.map((m) => monthLabel(m.month));
  const months = (values, label) => (paidSoFar.length > 1 ? { values, labels: since, label } : undefined);
  const unpaid = Math.max(0, totals.committed - totals.paid);
  // The biggest category last, where the chart is strongest.
  const byCategory = summary.by_category.filter((c) => c.cost > 0).sort((a, b) => a.cost - b.cost);
  const cards = [
    { label: 'Paid', value: totals.paid, format: short, hint: totals.committed ? `${Math.round((totals.paid / totals.committed) * 100)}% of what’s planned` : `${items.length} budget lines`, chart: months(paidSoFar), contrast: true },
    { label: 'Still to pay', value: totals.balance, format: short, hint: summary.overdue.length ? `${summary.overdue.length} overdue` : 'Nothing overdue', chart: months(paidSoFar.map((paid) => Math.max(0, totals.committed - paid)), 'Still to pay after each month') },
    totals.remaining !== null && totals.remaining < 0
      ? { label: 'Over budget by', value: -totals.remaining, format: short, hint: 'Plans exceed the total', chart: { kind: 'bars', values: [totals.budget, totals.committed], labels: ['Budget', 'Planned'], label: 'The budget and what is planned' } }
      : { label: 'Left in budget', value: totals.remaining === null ? '—' : totals.remaining, format: short, hint: 'Not yet planned', chart: totals.remaining === null ? undefined : { kind: 'bars', values: [totals.paid, unpaid, totals.remaining], labels: ['Paid', 'To pay', 'Left'], label: 'Paid, still to pay and left' } },
    { label: 'Total budget', value: totals.budget === null ? 'Not set' : totals.budget, format: short, hint: 'Click to change', onClick: () => setSettingTotal(true), chart: byCategory.length > 1 ? { kind: 'bars', values: byCategory.map((c) => c.cost), labels: byCategory.map((c) => categoryLabel(c.category)), label: 'Planned for each category' } : undefined },
  ];

  // What a card holds more of than fits is in tabs; the lists scroll.
  const tabs = {
    overview: overviewTabs({ summary, money, onAdd: () => setEditing('new'), empty: !items.length }),
    spending: spendingTabs({ summary, money }),
    payments: paymentTabs({ items, summary, money, pick: paymentPick.table }),
  }[view];

  return (
    <Page
      selection={linePick.selection || paymentPick.selection || documentSelection}
      search={view === 'items' ? 'Search budget lines' : false}
      actions={[
        { id: 'upload-bill', label: 'Upload a bill', icon: FileUp, onClick: () => setView('documents') },
        { id: 'add-item', label: 'Add a cost', icon: Plus, variant: 'secondary', onClick: () => setEditing('new') },
        { id: 'set-total', label: 'Set total budget', icon: Target, onClick: () => setSettingTotal(true) },
      ]}
      hero={(
        <AdminPageHero
          title="Budget"
          description="What everything costs, and what you’ve paid"
          breadcrumb="Budget"
        />
      )}
      figures={<AdminSummaryCards variant="plain" countUp cards={cards} columns={4} />}
      card={{ tabs }}
      panel={{ id: 'budget', title: 'Budget', icon: Wallet, namesOnly: true, items: VIEWS, activeId: view, onChange: setView }}
    >
      <BudgetAlerts conflicts={conflicts} credits={credits} items={items} money={money} />
      {view === 'spending' && !tabs.length && <EmptyState icon={PieChart} message="Nothing to show yet. Add your costs to see where the money goes." />}
      {view === 'items' && (
        <Items
          items={items}
          query={searchQuery}
          money={money}
          pick={linePick.table}
          onDetails={setDetails}
          onAdd={() => setEditing('new')}
        />
      )}
      {view === 'documents' && <DocumentInbox pickedId={doc?.id} onPick={setDoc} openId={openDoc} onOpen={setOpenDoc} />}

      <LineDialog item={items.find((i) => i.id === details)} money={money} deletePayment={deletePayment} onClose={() => setDetails(null)} />

      <ItemModal
        open={editing !== null}
        item={editing === 'new' ? null : editing}
        onClose={() => setEditing(null)}
        onSave={(values) => saveItem.run(editing === 'new' ? null : editing.id, values)}
      />
      <PaymentModal open={!!paying} item={paying} money={money} onClose={() => setPaying(null)} onSave={(values) => addPayment.run(paying.id, values)}
        canPrompt={!!data?.stk_push && !!paying?.can_stk_push} onPrompt={(values) => sendStkPush.run(paying.id, values)} />
      <TotalModal open={settingTotal} total={totals.budget} currency={currency} onClose={() => setSettingTotal(false)} onSave={(values) => saveTotal.run(values)} />
    </Page>
  );
}

/** What to know now, and paid against planned against the budget. */
function overviewTabs({ summary, money, onAdd, empty }) {
  const { totals } = summary;
  const warning = summary.insights.find((i) => i.tone === 'warning');
  const stand = {
    id: 'stand',
    label: 'Where you stand',
    content: (
      <>
        <Meter
          label="Budget"
          total={totals.budget ?? undefined}
          rest={totals.budget !== null ? 'Left' : undefined}
          format={money}
          parts={[
            { label: 'Paid', value: totals.paid, tone: 'ok' },
            { label: 'Still to pay', value: Math.max(0, totals.committed - totals.paid), tone: 'wait' },
          ]}
        />
        {warning && <p className="mt-5 flex gap-2 text-sm text-body"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" /><span><strong>{warning.title}.</strong> {warning.text}</span></p>}
      </>
    ),
  };
  const insights = {
    id: 'insights',
    label: 'Insights',
    content: (
      <>
        <ul className="-my-3 divide-y divide-tone-100">
          {summary.insights.map((insight) => {
            const tone = TONES[insight.tone] || TONES.info;
            return (
              <li key={insight.title} className="flex gap-3 py-3">
                <tone.icon className={`mt-0.5 h-5 w-5 shrink-0 ${tone.color}`} aria-hidden="true" />
                <div>
                  <div className="font-semibold text-ink">{insight.title}</div>
                  <div className="text-sm text-tone-600">{insight.text}</div>
                </div>
              </li>
            );
          })}
        </ul>
        {empty && <Button edit icon={Plus} variant="secondary" className="mt-6" onClick={onAdd}>Add your first cost</Button>}
      </>
    ),
  };
  return empty ? [insights] : [stand, insights];
}

/** A chart that takes the room the card has, and no less than it can be read at. */
function RoomyChart({ least, children }) {
  return (
    <div className="h-72 fit:h-full" style={{ minHeight: least }}>
      <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>
    </div>
  );
}

/** The charts: planned and paid by category, and what was paid each month. */
function spendingTabs({ summary, money }) {
  const chartData = summary.by_category.map((c) => ({ name: categoryLabel(c.category), Planned: c.cost, Paid: c.paid }));
  const monthly = summary.monthly.map((m) => ({ month: monthLabel(m.month), 'Paid that month': m.paid, 'Paid so far': m.cumulative }));
  const thousands = (v) => `${Math.round(v / 1000)}k`;
  const legend = (value) => <span className="text-sm text-tone-600">{value}</span>;

  return [
    chartData.length > 0 && {
      id: 'category',
      label: 'By category',
      content: (
        <RoomyChart least={Math.max(150, chartData.length * 30)}>
          <BarChart data={chartData} layout="vertical" margin={{ left: 8, right: 16 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={GRID} />
            <XAxis type="number" {...AXIS} tickFormatter={thousands} />
            <YAxis type="category" dataKey="name" width={150} {...AXIS} />
            <Tooltip {...TOOLTIP} formatter={(v) => money(v)} cursor={{ fill: 'rgba(166, 123, 91, 0.06)' }} />
            <Legend formatter={legend} />
            <Bar dataKey="Planned" fill="#C8A68E" radius={[0, 4, 4, 0]} />
            <Bar dataKey="Paid" fill="#8B9A7D" radius={[0, 4, 4, 0]} />
          </BarChart>
        </RoomyChart>
      ),
    },
    monthly.length > 0 && {
      id: 'time',
      label: 'Over time',
      content: (
        <RoomyChart least={150}>
          <AreaChart data={monthly} margin={{ left: 8, right: 16 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={GRID} />
            <XAxis dataKey="month" {...AXIS} />
            <YAxis {...AXIS} tickFormatter={thousands} />
            <Tooltip {...TOOLTIP} formatter={(v) => money(v)} />
            <Legend formatter={legend} />
            <Area type="monotone" dataKey="Paid so far" stroke="#A67B5B" fill="#C8A68E" fillOpacity={0.35} />
            <Area type="monotone" dataKey="Paid that month" stroke="#7C8B6A" fill="#8B9A7D" fillOpacity={0.4} />
          </AreaChart>
        </RoomyChart>
      ),
    },
  ].filter(Boolean);
}

/** Every budget line, by category. Pick one for its actions; its details open in a dialog. */
function Items({ items, query, money, pick, onDetails, onAdd }) {
  const q = (query || '').trim().toLowerCase();
  const groups = useMemo(() => Object.keys(BUDGET_CATEGORIES)
    .map((key) => ({ key, items: items.filter((i) => i.category === key && (!q || `${i.name} ${i.vendor || ''} ${i.notes || ''}`.toLowerCase().includes(q))) }))
    .filter((g) => g.items.length), [items, q]);

  if (!items.length) return <EmptyState icon={Wallet} message="No costs yet. Add the big ones first: the venue, catering and the traditional ceremony." action={{ label: 'Add a cost', icon: Plus, onClick: onAdd }} />;
  if (!groups.length) return <EmptyState icon={Wallet} message={`No budget lines match “${query}”.`} />;

  return groups.map((group) => {
    const sum = (field) => group.items.reduce((n, i) => n + Number(i[field] || 0), 0);
    return (
      <Block key={group.key} title={categoryLabel(group.key)} actions={<span className="text-sm text-tone-500">{money(sum('paid'))} paid of {money(sum('cost'))}</span>}>
        <ul className="divide-y divide-tone-100">
          {group.items.map((item) => {
            const overdue = item.balance > 0 && item.due_date && item.due_date < today();
            const picked = pick.selectedId === item.id;
            return (
              <PickRow
                key={item.id}
                title={item.name}
                picked={picked}
                onPick={() => pick.onSelect(picked ? null : item.id)}
                trailing={(
                  <button type="button" aria-haspopup="dialog" aria-label={`Details of ${item.name}`} title="Details" onClick={() => onDetails(item.id)} className="grid h-9 w-9 place-items-center rounded-full text-tone-500 transition-colors hover:bg-contrast/5 hover:text-ink">
                    <Maximize2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              >
                <p className="text-sm text-tone-500">
                  {[item.vendor, item.actual === null ? `Estimate ${money(item.estimated)}` : `Agreed ${money(item.actual)}`].filter(Boolean).join(' · ')}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <span className="h-1.5 w-32 overflow-hidden rounded-full bg-tone-200"><span className="block h-full rounded-full bg-positive" style={{ width: `${item.cost ? Math.min(100, (item.paid / item.cost) * 100) : 0}%` }} /></span>
                  <span className="text-tone-600">{item.balance > 0 ? `${money(item.balance)} to pay` : 'Paid in full'}</span>
                  {item.due_date && item.balance > 0 && <span className={overdue ? 'font-medium text-red-600' : 'text-tone-500'}>{overdue ? 'was due' : 'due'} {formatDay(item.due_date)}</span>}
                </div>
              </PickRow>
            );
          })}
        </ul>
      </Block>
    );
  });
}

/** One budget line in full: its numbers, its payment schedule and what's been paid. */
function LineDialog({ item, money, deletePayment, onClose }) {
  return (
    <AdminModal isOpen={!!item} onClose={onClose} title={item?.name || ''} size="lg">
      {item && (
        <>
          <Block>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
              {[
                ['Estimate', money(item.estimated)],
                ['Agreed price', item.actual === null ? 'Not yet' : money(item.actual)],
                ['Still to pay', money(item.balance)],
                ['Supplier', item.vendor],
                ['Phone', item.vendor_phone],
                ['Due', item.due_date && formatDay(item.due_date)],
              ].filter(([, v]) => v).map(([label, v]) => (
                <div key={label}><dt className="text-tone-500">{label}</dt><dd className="m-0 font-semibold text-ink">{v}</dd></div>
              ))}
            </dl>
            {item.notes && <p className="mt-3 whitespace-pre-wrap text-sm text-body">{item.notes}</p>}
          </Block>
          {item.schedule?.length > 0 && (
            <Block title="Payment Schedule" actions={item.contract && !item.contract.signed && <span className="text-sm text-tone-500">from an unsigned contract</span>}>
              <ul className="space-y-2 text-sm">
                {item.schedule.map((stage) => (
                  <li key={stage.id} className="flex flex-wrap items-center justify-between gap-2">
                    <span className={stage.paid ? 'text-tone-500 line-through' : 'text-body'}>
                      {stage.label}{stage.percent ? ` · ${Math.round(stage.percent * 10) / 10}%` : ''}{stage.refundable ? ' · refundable' : ''}
                    </span>
                    <span className="text-tone-600">
                      {stage.amount > 0 ? money(stage.amount) : '—'}
                      {stage.paid ? ' · paid' : stage.due_date ? ` · due ${formatDay(stage.due_date)}` : ''}
                      {!stage.paid && !stage.refundable && stage.amount > 0 && stage.outstanding < stage.amount ? ` · ${money(stage.outstanding)} left` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            </Block>
          )}
          <Block title="Payments">
            {item.payments.length === 0 ? <p className="text-sm text-tone-500">None yet.</p> : (
              <ul className="divide-y divide-tone-100">
                {item.payments.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                    <span className="text-tone-600">{formatDay(p.paid_on)} · {PAYMENT_METHODS[p.method] || p.method}{p.reference ? ` · ${p.reference}` : ''}{p.note ? ` · ${p.note}` : ''}</span>
                    <span className="flex items-center gap-2"><span className="font-semibold text-ink">{money(p.amount)}</span><Button edit size="icon-sm" variant="danger" icon={Trash2} aria-label="Remove payment" title="Remove payment" action={deletePayment} args={[p.id]} /></span>
                  </li>
                ))}
              </ul>
            )}
          </Block>
        </>
      )}
    </AdminModal>
  );
}

/** What is overdue, what comes next, and everything paid so far. */
function paymentTabs({ items, summary, money, pick }) {
  const all = items.flatMap((i) => i.payments.map((p) => ({ ...p, item: i.name }))).sort((a, b) => b.paid_on.localeCompare(a.paid_on));
  const list = (rows, tone) => (
    <ul className="-my-3 divide-y divide-tone-100">
      {rows.map((r) => (
        <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-3 py-2.5 text-sm">
          <span><span className="font-semibold text-ink">{r.name}</span>{r.vendor ? <span className="text-tone-500"> · {r.vendor}</span> : null}</span>
          <span className={tone}>{money(r.balance)} · {formatDay(r.due_date)}</span>
        </li>
      ))}
    </ul>
  );

  return [
    summary.overdue.length > 0 && { id: 'overdue', label: 'Overdue', content: list(summary.overdue, 'font-medium text-red-600') },
    {
      id: 'soon',
      label: 'Next 30 days',
      content: summary.upcoming.length ? list(summary.upcoming, 'text-body') : <p className="text-sm text-tone-500">Nothing due. Add due dates to your budget lines to see what’s coming.</p>,
    },
    {
      id: 'every',
      label: 'Every payment',
      content: all.length === 0 ? <p className="text-sm text-tone-500">No payments recorded yet.</p> : (
        <ul className="-my-3 divide-y divide-tone-100">
          {all.map((p) => (
            <PickRow
              key={p.id}
              title={p.item}
              picked={pick.selectedId === p.id}
              onPick={() => pick.onSelect(pick.selectedId === p.id ? null : p.id)}
              trailing={<span className="font-semibold text-ink">{money(p.amount)}</span>}
            >
              <p className="text-sm text-tone-500">{formatDay(p.paid_on)} · {PAYMENT_METHODS[p.method] || p.method}{p.reference ? ` · ${p.reference}` : ''}</p>
            </PickRow>
          ))}
        </ul>
      ),
    },
  ].filter(Boolean);
}

const EMPTY_ITEM = { name: '', category: 'venue', vendor: '', vendor_phone: '', estimated: '', actual: '', due_date: '', notes: '' };

function ItemModal({ open, item, onClose, onSave }) {
  const [form, setForm] = useState(EMPTY_ITEM);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (open) setForm(item ? { ...EMPTY_ITEM, ...Object.fromEntries(Object.entries(item).map(([k, v]) => [k, v ?? ''])) } : EMPTY_ITEM);
  }, [open, item]);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        name: form.name, category: form.category, vendor: form.vendor || null, vendor_phone: form.vendor_phone || null,
        estimated: Number(form.estimated || 0), actual: form.actual === '' ? null : Number(form.actual),
        due_date: form.due_date || null, notes: form.notes || null,
      });
      onClose();
    } catch {
      // The action already showed the error; keep the form open.
    }
    setSaving(false);
  };

  return (
    <AdminModal isOpen={open} onClose={onClose} title={item ? 'Edit cost' : 'Add a cost'} size="lg">
      <form onSubmit={submit} className="space-y-4">
        <AdminInput label="What is it?" required value={form.name} onChange={set('name')} placeholder="e.g. Tent and chairs" />
        <AdminSelect label="Category" value={form.category} onChange={set('category')}>
          {Object.entries(BUDGET_CATEGORIES).map(([key, c]) => <option key={key} value={key}>{c.label}</option>)}
        </AdminSelect>
        {BUDGET_CATEGORIES[form.category]?.hint && <p className="-mt-2 text-xs text-tone-500">{BUDGET_CATEGORIES[form.category].hint}</p>}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <AdminInput label="Estimate" type="number" min="0" step="1" required value={form.estimated} onChange={set('estimated')} />
          <AdminInput label="Agreed price (once you know it)" type="number" min="0" step="1" value={form.actual} onChange={set('actual')} />
          <AdminInput label="Supplier" value={form.vendor} onChange={set('vendor')} />
          <AdminInput label="Supplier’s phone" value={form.vendor_phone} onChange={set('vendor_phone')} />
          <AdminInput label="Balance due by" type="date" value={form.due_date} onChange={set('due_date')} />
        </div>
        <AdminTextarea label="Notes" rows={2} value={form.notes} onChange={set('notes')} />
        <Button edit type="submit" variant="secondary" fullWidth loading={saving} icon={Save}>Save</Button>
      </form>
    </AdminModal>
  );
}

/**
 * Recording a payment. Where the vendor can be paid by M-Pesa prompt
 * (payment Level 1, gated), the dialog can send a prompt instead.
 */
function PaymentModal({ open, item, money, onClose, onSave, canPrompt = false, onPrompt }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ amount: '', paid_on: today(), method: 'mpesa', reference: '', note: '' });
  const [saving, setSaving] = useState(false);
  const [mode, setMode] = useState('record');
  useEffect(() => {
    if (open && item) {
      setForm({ amount: item.balance || '', paid_on: today(), method: 'mpesa', reference: '', note: '' });
      setMode('record');
    }
  }, [open, item]);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({ ...form, amount: Number(form.amount), reference: form.reference || null, note: form.note || null });
      onClose();
    } catch {
      // The action already showed the error; keep the form open.
    }
    setSaving(false);
  };

  return (
    <AdminModal isOpen={open} onClose={onClose} title={item ? `Payment · ${item.name}` : 'Payment'}>
      {item && <p className="-mt-3 mb-4 text-sm text-tone-500">{money(item.balance)} still to pay.</p>}
      {canPrompt && item && (
        <fieldset className="mb-4">
          <legend className="sr-only">How to pay</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {[['record', 'Record a payment', 'Already paid; note it here'], ['prompt', 'Send an M-Pesa prompt', 'The payer pays the vendor from their phone']].map(([id, label, hint]) => (
              <label key={id} className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-2 text-sm ${mode === id ? 'border-accent bg-tint' : 'border-line'}`}>
                <input type="radio" name="payment_mode" checked={mode === id} onChange={() => setMode(id)} className="mt-1 accent-accent" />
                <span><span className="font-medium text-tone-800">{label}</span><span className="block text-xs text-tone-500">{hint}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {canPrompt && item && mode === 'prompt' ? (
        // The OKJT kit's prompt (lifted from Naoa's): follows the prompt at /stk-requests/{id}.
        <StkPrompt
          send={onPrompt} path="/stk-requests" money={money}
          amount={item.balance || ''} maxAmount={item.balance || undefined} payee={item.vendor || 'the vendor'}
          intro={`The payer gets a prompt on their phone to pay ${item.vendor || 'the vendor'} directly. Naoa never holds the money; the payment is added here once M-Pesa confirms it.`}
          onPaid={() => { queryClient.invalidateQueries({ queryKey: ['budget'] }); queryClient.invalidateQueries({ queryKey: ['tasks'] }); }}
          onDone={onClose}
        />
      ) : (
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <AdminInput label="Amount" type="number" min="1" step="1" required value={form.amount} onChange={set('amount')} />
          <AdminInput label="Paid on" type="date" required value={form.paid_on} onChange={set('paid_on')} />
          <AdminSelect label="How" value={form.method} onChange={set('method')}>
            {Object.entries(PAYMENT_METHODS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </AdminSelect>
          <AdminInput label="Reference (e.g. M-Pesa code)" value={form.reference} onChange={set('reference')} />
        </div>
        <AdminInput label="Note" value={form.note} onChange={set('note')} placeholder="e.g. Deposit" />
        <Button edit type="submit" variant="secondary" fullWidth loading={saving} icon={Save}>Record payment</Button>
      </form>
      )}
    </AdminModal>
  );
}

function TotalModal({ open, total, currency, onClose, onSave }) {
  const [form, setForm] = useState({ total: '', currency });
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (open) setForm({ total: total ?? '', currency }); }, [open, total, currency]);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({ total: form.total === '' ? null : Number(form.total), currency: form.currency || 'KES' });
      onClose();
    } catch {
      // The action already showed the error.
    }
    setSaving(false);
  };

  return (
    <AdminModal isOpen={open} onClose={onClose} title="Total budget">
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-tone-500">How much can you spend on the wedding in all, including the traditional ceremonies? Leave it empty if you haven’t decided.</p>
        <div className="grid grid-cols-[1fr_6rem] gap-3">
          <AdminInput label="Total" type="number" min="0" step="1" value={form.total} onChange={(e) => setForm({ ...form, total: e.target.value })} />
          <AdminInput label="Currency" maxLength={3} value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })} />
        </div>
        <Button edit type="submit" variant="secondary" fullWidth loading={saving} icon={Save}>Save</Button>
      </form>
    </AdminModal>
  );
}
