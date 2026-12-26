import { useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, ImagePlus, Link2, MessageSquareText, Undo2 } from 'lucide-react';
import { Button } from '@okjt/ui';
import { AdminSelect, AdminTextarea, useAdminAction } from '@okjt/dashboard';
import { useBudget } from '../../../hooks/useApiHooks';
import { paymentMessageService } from '../../../services/api';
import { formatMoney } from '../../../config/budget';

const KIND_LABELS = {
  mpesa_send: 'M-Pesa', mpesa_till: 'M-Pesa till', mpesa_paybill: 'M-Pesa paybill', mpesa_to_bank: 'M-Pesa to bank',
  bank_to_mpesa: 'Bank to M-Pesa', bank_to_paybill: 'Bank to paybill', bank_to_till: 'Bank to till', pesalink: 'PesaLink',
  bank_debit: 'Bank', reversal: 'Reversal',
};
const kindLabel = (row) => (row.kind === 'transfer_slip' ? `Transfer slip (${row.via})` : KIND_LABELS[row.kind] || 'Payment');
const FILE_TYPES = 'application/pdf,image/jpeg,image/png,image/webp';

/** "6 Feb 2026, 11:44" from "2026-02-06 11:44". */
const niceWhen = (at) => {
  if (!at) return 'No date in the message';
  const d = new Date(at.length > 10 ? at.replace(' ', 'T') : `${at}T00:00`);
  const date = d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  return at.length > 10 ? `${date}, ${at.slice(11)}` : date;
};

/**
 * Paste M-Pesa or bank messages (copied from the phone, or forwarded on
 * WhatsApp), or add screenshots and transfer slips (SWIFT, PesaLink, M-Pesa
 * receipts), which are turned into the same text first. Naoa reads them, matches a bank's alert to the M-Pesa message
 * for the same payment, groups a bill paid in parts, and suggests the budget
 * line; you choose what to record. Neither the text nor the files are stored.
 */
export default function PaymentMessages() {
  const { data: budget } = useBudget();
  const [text, setText] = useState('');
  const [result, setResult] = useState(null);
  const [choices, setChoices] = useState({});
  const [fileNotes, setFileNotes] = useState([]);
  const picker = useRef(null);

  const read = useAdminAction((value) => paymentMessageService.parse(value), {
    key: () => 'read', error: 'Could not read the messages.', rethrow: true,
  });
  const readFiles = useAdminAction((files) => paymentMessageService.readFiles(files), {
    key: () => 'files', error: 'Could not read those files. Use PDFs or photos under 10 MB, up to 10 at a time.', rethrow: true,
  });
  const record = useAdminAction((value, rows) => paymentMessageService.confirm(value, rows), {
    key: () => 'record',
    success: (res) => [res?.data?.recorded && `${res.data.recorded} ${res.data.recorded === 1 ? 'payment' : 'payments'} recorded`, res?.data?.reversed && `${res.data.reversed} reversed`].filter(Boolean).join(' · ') || 'Nothing recorded',
    error: 'Could not record the payments.', invalidate: [['budget'], ['tasks']], rethrow: true,
  });

  const items = budget?.items || [];
  const money = (n) => formatMoney(n, budget?.currency || 'KES');

  const submitRead = async (value = text) => {
    const res = await read.run(value).catch(() => null);
    const data = res?.data;
    if (!data) return;
    setResult(data);
    setChoices(Object.fromEntries(data.rows.map((r) => [r.index, {
      include: r.action === 'record' || r.action === 'reverse',
      budget_item_id: r.budget_item?.id ? String(r.budget_item.id) : '',
    }])));
  };

  /** Screenshots and slips become message text in the box, then are read like pasted text. */
  const addFiles = async (files) => {
    if (!files?.length) return;
    const res = await readFiles.run(files).catch(() => null);
    const data = res?.data;
    if (!data) return;
    setFileNotes(data.files || []);
    const combined = [text.trim(), data.text].filter(Boolean).join('\n\n');
    setText(combined);
    if (data.text) await submitRead(combined);
  };

  const chosen = useMemo(() => (result?.rows || []).filter((r) => choices[r.index]?.include && (r.kind === 'reversal' || choices[r.index]?.budget_item_id)), [result, choices]);

  const submitRecord = async () => {
    const done = await record.run(text, chosen.map((r) => ({
      index: r.index,
      action: r.kind === 'reversal' ? 'reverse' : 'record',
      budget_item_id: r.kind === 'reversal' ? null : Number(choices[r.index].budget_item_id),
    }))).catch(() => null);
    if (!done) return;
    setResult(null);
    setText('');
    setFileNotes([]);
  };

  const set = (index, patch) => setChoices((c) => ({ ...c, [index]: { ...c[index], ...patch } }));

  return (
    <div className="rounded-xl border border-tone-200 p-4">
      <div className="flex items-start gap-3">
        <MessageSquareText className="mt-1 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-ink">Paste payment messages</h3>
          <p className="text-sm text-tone-500">Copy M-Pesa or bank messages from your phone, or from WhatsApp, and paste them here, or add screenshots and transfer slips. Nothing is recorded until you choose.</p>
        </div>
      </div>

      {!result ? (
        <div className="mt-4 space-y-3">
          <AdminTextarea label="Messages" rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. UB6005SZ1Y Confirmed. Ksh9,120.00 sent to …" />
          <input ref={picker} type="file" accept={FILE_TYPES} multiple className="sr-only" aria-label="Screenshots or transfer slips" onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" disabled={!text.trim()} loading={read.pending} onClick={() => submitRead()}>Read the messages</Button>
            <Button icon={ImagePlus} loading={readFiles.pending} onClick={() => picker.current?.click()}>Add screenshots or slips</Button>
          </div>
          <FileNotes notes={fileNotes} />
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          <FileNotes notes={fileNotes} />
          {result.rows.length === 0 && <p className="text-sm text-tone-500">No payments found in what you pasted.</p>}
          <ul className="space-y-2">
            {result.rows.map((row) => {
              const c = choices[row.index] || {};
              const duplicate = row.action === 'duplicate';
              const reversal = row.kind === 'reversal';
              return (
                <li key={row.index} className={`rounded-xl border p-3 ${duplicate ? 'border-line bg-paper opacity-70' : 'border-line'}`}>
                  <div className="flex flex-wrap items-start gap-3">
                    <input
                      type="checkbox"
                      className="mt-1"
                      aria-label={`Record ${row.payee || 'payment'} ${row.amount ?? ''}`}
                      checked={!!c.include && !duplicate}
                      disabled={duplicate || (reversal && row.action !== 'reverse')}
                      onChange={(e) => set(row.index, { include: e.target.checked })}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-ink">
                        {reversal ? <><Undo2 className="mr-1 inline h-4 w-4" aria-hidden="true" />{row.message}</> : <>{money(row.amount)} to {row.payee || 'someone'}</>}
                      </p>
                      {!reversal && (
                        <p className="text-sm text-tone-500">
                          {kindLabel(row)} · {niceWhen(row.at)} · {[row.mpesa_ref, row.bank_ref].filter(Boolean).join(' / ') || 'no reference'}{row.purpose && <> · For {row.purpose}</>}
                        </p>
                      )}
                      <div className="mt-1 flex flex-wrap gap-2 text-xs">
                        {row.paired_with !== null && row.paired_with !== undefined && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-tint px-2 py-0.5 text-body"><Link2 className="h-3 w-3" aria-hidden="true" />Bank alert for the same payment found; counted once</span>
                        )}
                        {row.group && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-tint px-2 py-0.5 text-body"><ArrowLeftRight className="h-3 w-3" aria-hidden="true" />Part {row.group.part} of {row.group.of} · {money(row.group.total)} in all</span>
                        )}
                        {row.vendor && <span className="rounded-full bg-tint px-2 py-0.5 text-body">{row.vendor.name} (matched by {row.vendor.matched_by})</span>}
                        {duplicate && <span className="rounded-full bg-line px-2 py-0.5 text-soft">{row.message}</span>}
                      </div>
                    </div>
                    {!reversal && !duplicate && (
                      <div className="w-full sm:w-64">
                        <AdminSelect aria-label="Budget line" value={c.budget_item_id || ''} onChange={(e) => set(row.index, { budget_item_id: e.target.value, include: !!e.target.value })}>
                          <option value="">Choose a budget line…</option>
                          {items.map((item) => <option key={item.id} value={item.id}>{item.name}{item.balance > 0 ? ` (${money(item.balance)} to pay)` : ''}</option>)}
                        </AdminSelect>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          {result.skipped.length > 0 && (
            <details className="text-sm text-tone-500">
              <summary className="cursor-pointer">{result.skipped.length} {result.skipped.length === 1 ? 'piece' : 'pieces'} of text skipped</summary>
              <ul className="mt-2 space-y-1">{result.skipped.map((s) => <li key={s.index}>{s.reason}: “{s.raw.slice(0, 80)}{s.raw.length > 80 ? '…' : ''}”</li>)}</ul>
            </details>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button onClick={() => setResult(null)}>Back</Button>
            <Button variant="secondary" disabled={!chosen.length} loading={record.pending} onClick={submitRecord}>
              {chosen.length ? `Record ${chosen.length} ${chosen.length === 1 ? 'payment' : 'payments'}` : 'Nothing chosen'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/** What each added file gave: how many payments, or why none. */
function FileNotes({ notes }) {
  if (!notes.length) return null;
  return (
    <ul className="space-y-1 text-sm" aria-label="Files read">
      {notes.map((f, i) => (
        <li key={`${f.name}-${i}`} className={f.error ? 'text-amber-700' : 'text-tone-500'}>
          <span title={f.name}>{f.name.length > 40 ? `${f.name.slice(0, 18)}…${f.name.slice(-18)}` : f.name}</span>: {f.error || `${f.found} ${f.found === 1 ? 'payment' : 'payments'} found${f.read_by === 'reader' ? ' (copied from the image; check it)' : ''}`}
        </li>
      ))}
    </ul>
  );
}
