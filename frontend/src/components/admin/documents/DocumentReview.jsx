import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { Button } from '@okjt/ui';
import { AdminInput, AdminSelect } from '@okjt/dashboard';
import { TwoPaneDialog } from '@okjt/dashboard';
import DocumentProgress from './DocumentProgress';
import PlanReview from './PlanReview';
import { PLAN_KINDS } from './planKinds';
import { documentService } from '../../../services/api';
import { BUDGET_CATEGORIES, formatMoney } from '../../../config/budget';
import { ContractFields, ReceiptFields } from './ContractFields';
import { DUE_RULES, checkSchedule } from './schedule';

const EMPTY_FIELDS = {
  kind: 'invoice', vendor: { name: '', phone: '', email: '', kra_pin: '' }, number: '', issued_on: '', due_on: '', valid_until: '',
  currency: 'KES', lines: [{ description: '', quantity: '', unit_price: '', amount: '' }], deposit_paid: '', total: '',
  balance: '', payment_details: [], category: 'other', payment_terms: [],
  contract: { value: '', signed: false, event_date: '', service_start: '', service_end: '', music_off_by: '', stages: [], deadlines: [] },
  payment: { amount: '', paid_on: '', reference: '', method: 'mpesa', applied_to_number: '', unapplied: false },
};

const KINDS = { invoice: 'An invoice', quote: 'A quote or estimate', receipt: 'A receipt for a payment', contract: 'A contract or agreement', other: 'Something else' };

const PAYMENT_ACTIONS = {
  payment: 'Record it as a payment on the budget line',
  credit: 'Keep it as credit with the vendor until there’s a bill',
  duplicate: 'It’s already recorded — change nothing',
};

const BILL_ACTIONS = {
  new: 'Add it as a new bill',
  revise: 'It replaces the bill we already have (a newer version)',
  older: 'It’s an earlier version — keep it in the history only',
  duplicate: 'It’s the same bill again — change nothing',
};

const num = (v) => (v === '' || v === null || v === undefined ? null : Number(v));
const n0 = (v) => (v === null || v === undefined ? '' : String(v));

/** The same sums the server checks (ExtractionChecks), live as fields are edited. */
function checkSums(f) {
  if (f.kind === 'contract') return checkSchedule(f.contract.stages, f.contract.value);
  if (f.kind === 'receipt' && num(f.payment.amount) !== null) return [];
  const out = [];
  f.lines.forEach((l) => {
    if (num(l.quantity) !== null && num(l.unit_price) !== null && num(l.amount) !== null) {
      const expected = num(l.quantity) * num(l.unit_price);
      const ok = Math.abs(expected - num(l.amount)) <= 1;
      out.push({ ok, message: ok ? `${l.description}: ${l.quantity} × ${l.unit_price} = ${l.amount}` : `${l.description}: ${l.quantity} × ${l.unit_price} is ${expected}, not ${l.amount}` });
    }
  });
  const sum = f.lines.reduce((t, l) => t + (num(l.amount) || 0), 0);
  if (f.lines.length && num(f.total) !== null) {
    const ok = Math.abs(sum - num(f.total)) <= 1;
    out.push({ ok, message: ok ? `The lines add up to the total of ${num(f.total).toLocaleString('en-KE')}` : `The lines add up to ${sum.toLocaleString('en-KE')}, but the total says ${num(f.total).toLocaleString('en-KE')}` });
  }
  if (num(f.total) !== null && num(f.balance) !== null) {
    const expected = num(f.total) - (num(f.deposit_paid) || 0);
    const ok = Math.abs(expected - num(f.balance)) <= 1;
    out.push({ ok, message: ok ? `Total less what’s paid leaves ${num(f.balance).toLocaleString('en-KE')}` : `Total less what’s paid is ${expected.toLocaleString('en-KE')}, but the balance says ${num(f.balance).toLocaleString('en-KE')}` });
  }
  return out;
}

function toForm(fields) {
  if (!fields) return EMPTY_FIELDS;
  return {
    ...EMPTY_FIELDS,
    ...fields,
    vendor: { ...EMPTY_FIELDS.vendor, ...Object.fromEntries(Object.entries(fields.vendor || {}).map(([k, v]) => [k, v ?? ''])) },
    number: fields.number ?? '', issued_on: fields.issued_on ?? '', due_on: fields.due_on ?? '', valid_until: fields.valid_until ?? '',
    lines: (fields.lines?.length ? fields.lines : EMPTY_FIELDS.lines).map((l) => ({ description: l.description, quantity: n0(l.quantity), unit_price: n0(l.unit_price), amount: n0(l.amount) })),
    deposit_paid: n0(fields.deposit_paid), total: n0(fields.total), balance: n0(fields.balance),
    contract: {
      ...EMPTY_FIELDS.contract,
      ...Object.fromEntries(Object.entries(fields.contract || {}).map(([k, v]) => [k, v ?? ''])),
      signed: !!fields.contract?.signed,
      stages: (fields.contract?.stages || []).map((st) => ({ ...st, percent: n0(st.percent), amount: n0(st.amount), offset_days: n0(st.offset_days), date: st.date ?? '' })),
      deadlines: (fields.contract?.deadlines || []).map((d) => ({ ...d, offset_days: n0(d.offset_days), date: d.date ?? '' })),
    },
    payment: { ...EMPTY_FIELDS.payment, ...Object.fromEntries(Object.entries(fields.payment || {}).map(([k, v]) => [k, v ?? ''])), unapplied: !!fields.payment?.unapplied, method: fields.payment?.method || 'mpesa' },
  };
}

const blankToNull = (row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v === '' ? null : v]));

/**
 * Review a document before anything reaches the budget: the original beside
 * what Naoa read, the sums checked, and where it will go (vendor, budget line,
 * new bill or a version of one already there). Failed documents open here too,
 * for the details to be typed in by hand.
 */
export default function DocumentReview({ document: doc, onClose, onConfirm, onReject, onRetry }) {
  const [section, setSection] = useState('document');
  const [form, setForm] = useState(EMPTY_FIELDS);
  const [edited, setEdited] = useState(false);
  const [action, setAction] = useState('new');
  const [recordDeposit, setRecordDeposit] = useState(true);
  const [applyCredit, setApplyCredit] = useState(true);
  const [paymentAction, setPaymentAction] = useState('credit');
  const [preview, setPreview] = useState(null);
  const [saving, setSaving] = useState(false);

  const extraction = doc?.extraction;
  const matches = extraction?.matches;
  const reading = doc && ['queued', 'reading'].includes(doc.status);

  useEffect(() => {
    if (!doc) return;
    setForm(toForm(extraction?.fields));
    setEdited(!extraction);
    setAction(matches?.bill?.action || 'new');
    setRecordDeposit(matches?.deposit?.action !== 'already_recorded');
    setApplyCredit(true);
    setPaymentAction(matches?.payment?.action || 'credit');
    setSection(doc.status === 'failed' ? 'fields' : 'document');
  }, [doc?.id, extraction?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!doc || doc.file_deleted_at) return undefined;
    let url;
    documentService.file(doc.id).then((res) => { url = URL.createObjectURL(res.data); setPreview(url); }).catch(() => setPreview(null));
    return () => { if (url) URL.revokeObjectURL(url); setPreview(null); };
  }, [doc?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const checks = useMemo(() => checkSums(form), [form]);
  const failing = checks.filter((c) => !c.ok).length;

  if (!doc) return null;
  if (!reading && PLAN_KINDS.includes(extraction?.fields?.kind)) {
    return <PlanReview document={doc} preview={preview} onClose={onClose} onConfirm={onConfirm} onReject={onReject} />;
  }

  const update = (patch) => { setForm((f) => ({ ...f, ...patch })); setEdited(true); };
  const updateLine = (i, patch) => update({ lines: form.lines.map((l, j) => (j === i ? { ...l, ...patch } : l)) });
  const money = (v) => formatMoney(v, form.currency || 'KES');
  const isContract = form.kind === 'contract';
  const isReceipt = form.kind === 'receipt';
  const ready = form.vendor.name && (
    isContract ? (form.contract.value !== '' || form.contract.stages.length > 0)
      : isReceipt ? form.payment.amount !== ''
        : form.total !== ''
  );

  const confirm = async () => {
    setSaving(true);
    try {
      const body = isContract ? {} : isReceipt
        ? { payment_action: paymentAction }
        : { bill_action: action, record_deposit: recordDeposit, apply_credit: !!matches?.credit && applyCredit };
      if (!isContract && !isReceipt && (action !== 'new' || matches?.bill?.related_bill_id)) body.related_bill_id = matches?.bill?.related_bill_id ?? null;
      if (edited) {
        body.fields = {
          ...form,
          lines: form.lines.filter((l) => l.description && l.amount !== '').map((l) => ({ ...l, quantity: num(l.quantity), unit_price: num(l.unit_price), amount: num(l.amount) })),
          deposit_paid: num(form.deposit_paid), total: num(form.total), balance: num(form.balance),
          contract: {
            ...blankToNull(form.contract),
            stages: form.contract.stages.filter((st) => st.label).map(blankToNull),
            deadlines: form.contract.deadlines.filter((d) => d.label).map(blankToNull),
          },
          payment: blankToNull(form.payment),
        };
      }
      await onConfirm(doc.id, body);
      onClose();
    } catch {
      // The action showed the error; stay open.
    }
    setSaving(false);
  };

  const sections = [
    { id: 'document', label: 'The document', hint: doc.original_name, done: true },
    { id: 'fields', label: 'What we read', hint: edited ? 'Edited by you' : 'Check and correct', done: !!extraction },
    { id: 'checks', label: 'The sums', hint: failing ? `${failing} to look at` : checks.length ? 'All add up' : 'Nothing to check', done: !failing },
    { id: 'where', label: 'Where it goes', hint: isContract ? 'Fee, stages and to-dos' : (isReceipt ? PAYMENT_ACTIONS[paymentAction] : BILL_ACTIONS[action])?.split(' —')[0], done: true },
  ];

  const finished = ['confirmed', 'rejected', 'duplicate'].includes(doc.status);
  const FINISHED_NOTE = { confirmed: 'Already added to your budget', rejected: 'You dismissed this document', duplicate: 'Marked as a duplicate; nothing was changed' };

  const footer = reading ? (
    <Button onClick={onClose}>Close — keep reading in the background</Button>
  ) : finished ? (
    <Button onClick={onClose}>Close</Button>
  ) : (
    <>
      {doc.status === 'failed' && <Button onClick={() => onRetry(doc.id)}>Try reading again</Button>}
      <Button onClick={() => { onReject(doc.id); onClose(); }}>Dismiss</Button>
      <Button variant="secondary" onClick={confirm} loading={saving} disabled={!ready}>
        {(isReceipt ? paymentAction : !isContract && action) === 'duplicate' ? 'Mark as duplicate' : isReceipt && paymentAction === 'credit' ? 'Keep as credit' : 'Add to budget'}
      </Button>
    </>
  );

  return (
    <TwoPaneDialog
      open
      title={doc.original_name}
      subtitle={reading ? 'Naoa is reading this now' : finished ? FINISHED_NOTE[doc.status] : doc.status === 'failed' ? doc.error : 'Nothing is added to your budget until you confirm'}
      sections={reading ? sections.slice(0, 1) : sections}
      active={reading ? 'document' : section}
      onSelect={setSection}
      onClose={onClose}
      footer={footer}
    >
      {(reading || section === 'document') && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_16rem]">
          <div className="min-h-[18rem] overflow-hidden rounded-xl border border-line bg-paper">
            {doc.file_deleted_at && <p className="p-6 text-sm text-tone-500">The file was deleted to protect the people named in it. What Naoa read from it is kept.</p>}
            {!preview && !doc.file_deleted_at && <p className="p-6 text-sm text-tone-500">Loading the document…</p>}
            {preview && doc.mime === 'application/pdf' && <iframe title={doc.original_name} src={preview} className="h-[28rem] w-full" />}
            {preview && doc.mime !== 'application/pdf' && <img src={preview} alt={`Uploaded: ${doc.original_name}`} className="mx-auto max-h-[28rem] object-contain" />}
          </div>
          <div className="space-y-4">
            {reading ? <DocumentProgress document={doc} /> : (
              <dl className="space-y-3 text-sm">
                <div><dt className="text-tone-500">From</dt><dd className="font-semibold text-ink">{form.vendor.name || '—'}</dd></div>
                {isContract && (
                  <>
                    <div><dt className="text-tone-500">Fee agreed</dt><dd className="font-semibold text-ink">{form.contract.value === '' ? 'Not stated' : money(form.contract.value)}</dd></div>
                    <div>
                      <dt className="text-tone-500">Payment stages</dt>
                      <dd>{form.contract.stages.length ? form.contract.stages.map((st) => `${st.label}${st.percent !== '' ? ` ${st.percent}%` : ''}`).join(', ') : '—'}</dd>
                    </div>
                    <div><dt className="text-tone-500">Signed</dt><dd>{form.contract.signed ? 'Yes' : 'Not signed — a draft'}</dd></div>
                  </>
                )}
                {isReceipt && (
                  <>
                    <div><dt className="text-tone-500">Amount received</dt><dd className="font-semibold text-ink">{form.payment.amount === '' ? '—' : money(form.payment.amount)}</dd></div>
                    <div><dt className="text-tone-500">Reference</dt><dd>{form.payment.reference || '—'}</dd></div>
                  </>
                )}
                {!isContract && !isReceipt && (
                  <>
                    <div><dt className="text-tone-500">Total</dt><dd className="font-semibold text-ink">{form.total === '' ? '—' : money(form.total)}</dd></div>
                    <div><dt className="text-tone-500">Already paid</dt><dd>{form.deposit_paid === '' ? '—' : money(form.deposit_paid)}</dd></div>
                    <div><dt className="text-tone-500">Still to pay</dt><dd className="font-semibold text-ink">{form.balance === '' ? '—' : money(form.balance)}</dd></div>
                  </>
                )}
                {(matches?.contract || matches?.payment || matches?.bill) && <div className="rounded-xl bg-tint p-3 text-body">{(isContract ? matches?.contract : isReceipt ? matches?.payment : matches?.bill)?.message}</div>}
              </dl>
            )}
          </div>
        </div>
      )}

      {!reading && section === 'fields' && (
        <div className="space-y-5">
          {extraction?.fields?.derived?.length > 0 && (
            <p className="rounded-xl bg-tint p-3 text-sm text-body">Worked out from the document, not written on it: {extraction.fields.derived.join(' and ')}.</p>
          )}
          <AdminSelect label="This is" value={form.kind} onChange={(e) => update({ kind: e.target.value })}>
            {Object.entries(KINDS).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
          </AdminSelect>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <AdminInput label="Vendor" required value={form.vendor.name} onChange={(e) => update({ vendor: { ...form.vendor, name: e.target.value } })} />
            <AdminInput label="Vendor’s phone" value={form.vendor.phone} onChange={(e) => update({ vendor: { ...form.vendor, phone: e.target.value } })} />
            {!isContract && !isReceipt && <AdminInput label="Invoice or quote number" value={form.number} onChange={(e) => update({ number: e.target.value })} />}
            <AdminSelect label="Category" value={form.category} onChange={(e) => update({ category: e.target.value })}>
              {Object.entries(BUDGET_CATEGORIES).map(([key, c]) => <option key={key} value={key}>{c.label}</option>)}
            </AdminSelect>
            {!isContract && !isReceipt && <AdminInput label="Date on the document" type="date" value={form.issued_on} onChange={(e) => update({ issued_on: e.target.value })} />}
            {!isContract && !isReceipt && <AdminInput label="Balance due by" type="date" value={form.due_on} onChange={(e) => update({ due_on: e.target.value })} />}
            {form.kind === 'quote' && <AdminInput label="Quote valid until" type="date" value={form.valid_until} onChange={(e) => update({ valid_until: e.target.value })} />}
          </div>

          {isContract && <ContractFields contract={form.contract} onChange={(contract) => update({ contract })} />}
          {isReceipt && <ReceiptFields payment={form.payment} onChange={(payment) => update({ payment })} />}

          {!isContract && !isReceipt && (
          <>
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-ink">Lines</legend>
            <div className="space-y-2">
              {form.lines.map((line, i) => (
                <div key={i} className="grid grid-cols-[1fr_4.5rem_6rem_7rem_2rem] items-end gap-2">
                  <AdminInput label={i === 0 ? 'Description' : undefined} aria-label="Description" value={line.description} onChange={(e) => updateLine(i, { description: e.target.value })} />
                  <AdminInput label={i === 0 ? 'Qty' : undefined} aria-label="Quantity" type="number" value={line.quantity} onChange={(e) => updateLine(i, { quantity: e.target.value })} />
                  <AdminInput label={i === 0 ? 'Price' : undefined} aria-label="Unit price" type="number" value={line.unit_price} onChange={(e) => updateLine(i, { unit_price: e.target.value })} />
                  <AdminInput label={i === 0 ? 'Amount' : undefined} aria-label="Amount" type="number" value={line.amount} onChange={(e) => updateLine(i, { amount: e.target.value })} />
                  <button type="button" onClick={() => update({ lines: form.lines.filter((_, j) => j !== i) })} className="mb-1 rounded-lg p-2 text-tone-500 hover:bg-tint" aria-label={`Remove line ${i + 1}`}>
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
            <button type="button" onClick={() => update({ lines: [...form.lines, { description: '', quantity: '', unit_price: '', amount: '' }] })} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-accent">
              <Plus className="h-4 w-4" aria-hidden="true" /> Add a line
            </button>
          </fieldset>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <AdminInput label="Total" type="number" required value={form.total} onChange={(e) => update({ total: e.target.value })} />
            <AdminInput label="Already paid (deposit)" type="number" value={form.deposit_paid} onChange={(e) => update({ deposit_paid: e.target.value })} />
            <AdminInput label="Still to pay" type="number" value={form.balance} onChange={(e) => update({ balance: e.target.value })} />
          </div>
          </>
          )}
        </div>
      )}

      {!reading && section === 'checks' && (
        <ul className="space-y-2">
          {checks.length === 0 && <li className="text-sm text-tone-500">There were no sums to check on this document.</li>}
          {checks.map((c) => (
            <li key={c.message} className={`flex items-start gap-3 rounded-xl border p-3 text-sm ${c.ok ? 'border-line' : 'border-amber-200 bg-amber-50'}`}>
              {c.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-positive" aria-hidden="true" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />}
              <span>{c.message}</span>
            </li>
          ))}
        </ul>
      )}

      {!reading && section === 'where' && (
        <div className="space-y-5 text-sm">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-line p-3">
              <p className="text-tone-500">Vendor</p>
              <p className="font-semibold text-ink">{matches?.vendor?.action === 'existing' ? matches.vendor.name : `New: ${form.vendor.name || '—'}`}</p>
            </div>
            <div className="rounded-xl border border-line p-3">
              <p className="text-tone-500">Budget line</p>
              <p className="font-semibold text-ink">{matches?.budget_item?.action === 'existing' ? matches.budget_item.name : `New: ${matches?.budget_item?.name || 'a new line'}`}</p>
            </div>
          </div>
          {isContract && (
            <div className="space-y-2">
              {matches?.contract && <p className="rounded-xl bg-tint p-3 text-body">{matches.contract.message}</p>}
              <p className="font-semibold text-ink">What will be set up</p>
              <ul className="list-disc space-y-1 pl-5 text-body">
                {form.contract.value !== '' && <li>The budget line’s agreed price: {money(form.contract.value)}</li>}
                {form.contract.stages.filter((st) => st.label).map((st) => (
                  <li key={st.label}>A payment reminder: {st.label}{st.percent !== '' ? ` (${st.percent}%${st.percent_of === 'balance' ? ' of the balance' : ''})` : ''} — {DUE_RULES[st.due_rule]?.toLowerCase()}{st.offset_days !== '' && st.offset_days !== null ? `, ${st.offset_days} days` : ''}{st.refundable ? ' · refundable' : ''}</li>
                ))}
                {form.contract.deadlines.filter((d) => d.label).map((d) => <li key={d.label}>A to-do: {d.label}</li>)}
              </ul>
              {!form.contract.signed && <p className="text-xs text-tone-500">This contract isn’t signed, so it’s recorded as a draft.</p>}
            </div>
          )}
          {isReceipt && (
            <fieldset className="space-y-2">
              <legend className="mb-1 font-semibold text-ink">This payment of {money(form.payment.amount)}</legend>
              {Object.entries(PAYMENT_ACTIONS)
                .filter(([key]) => (key !== 'payment' || matches?.budget_item) && (key !== 'duplicate' || matches?.payment?.action === 'duplicate'))
                .map(([key, label]) => (
                  <label key={key} className={`flex cursor-pointer gap-3 rounded-xl border p-3 ${paymentAction === key ? 'border-ink bg-tint' : 'border-line'}`}>
                    <input type="radio" name="payment-action" value={key} checked={paymentAction === key} onChange={() => setPaymentAction(key)} />
                    <span>{label}{matches?.payment?.action === key && <span className="ml-2 text-xs font-semibold text-accent">Suggested</span>}</span>
                  </label>
                ))}
              {matches?.payment && <p className="text-xs text-tone-500">{matches.payment.message}.</p>}
            </fieldset>
          )}
          {!isContract && !isReceipt && (
          <>
          <fieldset className="space-y-2">
            <legend className="mb-1 font-semibold text-ink">This bill</legend>
            {Object.entries(BILL_ACTIONS)
              .filter(([key]) => key === 'new' || matches?.bill?.related_bill_id)
              .map(([key, label]) => (
                <label key={key} className={`flex cursor-pointer gap-3 rounded-xl border p-3 ${action === key ? 'border-ink bg-tint' : 'border-line'}`}>
                  <input type="radio" name="bill-action" value={key} checked={action === key} onChange={() => setAction(key)} />
                  <span>{label}{matches?.bill?.action === key && <span className="ml-2 text-xs font-semibold text-accent">Suggested</span>}</span>
                </label>
              ))}
          </fieldset>
          {num(form.deposit_paid) > 0 && action !== 'duplicate' && (
            <label className="flex gap-3">
              <input type="checkbox" checked={recordDeposit} onChange={(e) => setRecordDeposit(e.target.checked)} />
              <span>
                Record the {money(form.deposit_paid)} already paid as a payment
                {matches?.deposit?.action === 'already_recorded' && <span className="block text-xs text-tone-500">It looks like it’s already recorded; it won’t be counted twice either way.</span>}
              </span>
            </label>
          )}
          {matches?.credit && action !== 'duplicate' && action !== 'older' && (
            <label className="flex gap-3">
              <input type="checkbox" checked={applyCredit} onChange={(e) => setApplyCredit(e.target.checked)} />
              <span>
                Put the {money(matches.credit.amount)} you already paid this vendor towards this bill
                <span className="block text-xs text-tone-500">{matches.credit.message}.</span>
              </span>
            </label>
          )}
          </>
          )}
        </div>
      )}
    </TwoPaneDialog>
  );
}
