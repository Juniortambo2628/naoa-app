import { Plus, Trash2 } from 'lucide-react';
import { AdminInput, AdminSelect } from '@okjt/dashboard';
import { PAYMENT_METHODS } from '../../../config/budget';
import { DUE_RULES, EMPTY_DEADLINE, EMPTY_STAGE, usesDays } from './schedule';

function When({ row, onChange, label }) {
  return (
    <div className="grid grid-cols-[1fr_6rem] gap-2">
      <AdminSelect label={label ? 'When' : undefined} aria-label="When" value={row.due_rule} onChange={(e) => onChange({ due_rule: e.target.value })}>
        {Object.entries(DUE_RULES).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </AdminSelect>
      {usesDays(row.due_rule) && <AdminInput label={label ? 'Days' : undefined} aria-label="Days" type="number" min="0" value={row.offset_days ?? ''} onChange={(e) => onChange({ offset_days: e.target.value })} />}
      {row.due_rule === 'fixed_date' && <AdminInput label={label ? 'Date' : undefined} aria-label="Date" type="date" value={row.date ?? ''} onChange={(e) => onChange({ date: e.target.value })} />}
    </div>
  );
}

/** A contract's fee, hours, payment stages and deadlines. */
export function ContractFields({ contract, onChange }) {
  const set = (patch) => onChange({ ...contract, ...patch });
  const setRow = (key, i, patch) => set({ [key]: contract[key].map((r, j) => (j === i ? { ...r, ...patch } : r)) });
  const drop = (key, i) => set({ [key]: contract[key].filter((_, j) => j !== i) });

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <AdminInput label="Fee agreed" type="number" min="0" value={contract.value ?? ''} onChange={(e) => set({ value: e.target.value })} />
        <AdminInput label="Event date in the contract" type="date" value={contract.event_date ?? ''} onChange={(e) => set({ event_date: e.target.value })} />
        <label className="flex items-end gap-2 pb-2 text-sm">
          <input type="checkbox" checked={!!contract.signed} onChange={(e) => set({ signed: e.target.checked })} /> Signed by both sides
        </label>
        <AdminInput label="Vendor starts at" type="time" value={contract.service_start ?? ''} onChange={(e) => set({ service_start: e.target.value })} />
        <AdminInput label="Vendor finishes at" type="time" value={contract.service_end ?? ''} onChange={(e) => set({ service_end: e.target.value })} />
        <AdminInput label="Venue: music off by" type="time" value={contract.music_off_by ?? ''} onChange={(e) => set({ music_off_by: e.target.value })} />
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-ink">Payment stages</legend>
        <div className="space-y-3">
          {contract.stages.map((stage, i) => (
            <div key={i} className="rounded-xl border border-line p-3">
              <div className="grid grid-cols-1 items-end gap-2 sm:grid-cols-[1fr_5rem_8rem_7rem_2rem]">
                <AdminInput label="Stage" value={stage.label} onChange={(e) => setRow('stages', i, { label: e.target.value })} placeholder="e.g. Booking deposit" />
                <AdminInput label="%" type="number" min="0" max="100" value={stage.percent ?? ''} onChange={(e) => setRow('stages', i, { percent: e.target.value })} />
                <AdminSelect label="Of" value={stage.percent_of} onChange={(e) => setRow('stages', i, { percent_of: e.target.value })}>
                  <option value="total">the whole fee</option>
                  <option value="balance">the balance left</option>
                </AdminSelect>
                <AdminInput label="Or amount" type="number" min="0" value={stage.amount ?? ''} onChange={(e) => setRow('stages', i, { amount: e.target.value })} />
                <button type="button" onClick={() => drop('stages', i)} className="mb-1 rounded-lg p-2 text-tone-500 hover:bg-tint" aria-label={`Remove stage ${i + 1}`}>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div className="mt-2 grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_auto]">
                <When row={stage} label onChange={(patch) => setRow('stages', i, patch)} />
                <label className="flex items-center gap-2 pb-2 text-sm">
                  <input type="checkbox" checked={!!stage.refundable} onChange={(e) => setRow('stages', i, { refundable: e.target.checked })} /> Refundable deposit
                </label>
              </div>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => set({ stages: [...contract.stages, EMPTY_STAGE] })} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-accent">
          <Plus className="h-4 w-4" aria-hidden="true" /> Add a stage
        </button>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-ink">Deadlines (each becomes a to-do)</legend>
        <div className="space-y-2">
          {contract.deadlines.map((deadline, i) => (
            <div key={i} className="grid grid-cols-1 items-end gap-2 sm:grid-cols-[1fr_16rem_2rem]">
              <AdminInput aria-label="Deadline" value={deadline.label} onChange={(e) => setRow('deadlines', i, { label: e.target.value })} placeholder="e.g. Confirm final guest numbers" />
              <When row={deadline} onChange={(patch) => setRow('deadlines', i, patch)} />
              <button type="button" onClick={() => drop('deadlines', i)} className="mb-1 rounded-lg p-2 text-tone-500 hover:bg-tint" aria-label={`Remove deadline ${i + 1}`}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => set({ deadlines: [...contract.deadlines, EMPTY_DEADLINE] })} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-accent">
          <Plus className="h-4 w-4" aria-hidden="true" /> Add a deadline
        </button>
      </fieldset>
    </div>
  );
}

/** A payment shown on a vendor's receipt. */
export function ReceiptFields({ payment, onChange }) {
  const set = (patch) => onChange({ ...payment, ...patch });
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <AdminInput label="Amount received" type="number" min="0" required value={payment.amount ?? ''} onChange={(e) => set({ amount: e.target.value })} />
        <AdminInput label="Paid on" type="date" value={payment.paid_on ?? ''} onChange={(e) => set({ paid_on: e.target.value })} />
        <AdminInput label="Reference (e.g. M-Pesa code)" value={payment.reference ?? ''} onChange={(e) => set({ reference: e.target.value })} />
        <AdminSelect label="How" value={payment.method} onChange={(e) => set({ method: e.target.value })}>
          {Object.entries(PAYMENT_METHODS).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
        </AdminSelect>
      </div>
      <label className="flex gap-2 text-sm">
        <input type="checkbox" checked={!!payment.unapplied} onChange={(e) => set({ unapplied: e.target.checked })} />
        The receipt says this isn’t against an invoice yet (an advance or overpayment)
      </label>
    </div>
  );
}
