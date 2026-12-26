import { useState } from 'react';
import { CheckCircle2, UserPlus } from 'lucide-react';
import { Button } from '@okjt/ui';
import { TwoPaneDialog } from '@okjt/dashboard';


const KIND_NAMES = { programme: 'Programme', room_list: 'Room list', key_persons: 'Key persons' };
const day = (d) => (d ? new Date(`${d}T00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '—');

/**
 * Checking a programme, room list or key-persons sheet before it goes into
 * the plan: who each name was matched to on the guest list, the rooms and the
 * run-sheet slots it will add. Names not on the guest list can be added as
 * guests, or left out (a slot keeps the name in its notes).
 */
export default function PlanReview({ document: doc, preview, onClose, onConfirm, onReject }) {
  const fields = doc.extraction.fields;
  const plan = fields.plan;
  const matches = doc.extraction.matches || {};
  const sections = [
    { id: 'document', label: 'The document', hint: doc.original_name, done: true },
    { id: 'names', label: 'Names', hint: `${(matches.names || []).filter((n) => !n.guest).length} not on the guest list`, done: true },
    plan.people.length && { id: 'people', label: 'Team', hint: `${plan.people.length} people`, done: true },
    plan.rooms.length && { id: 'rooms', label: 'Rooms', hint: `${plan.rooms.length} rooms`, done: true },
    plan.slots.length && { id: 'slots', label: 'Run-sheet', hint: `${plan.slots.length} slots`, done: true },
  ].filter(Boolean);
  const [section, setSection] = useState('names');
  const [addMissing, setAddMissing] = useState(true);
  const [saving, setSaving] = useState(false);
  const finished = doc.status !== 'needs_review';
  const guestOf = (name) => (matches.names || []).find((n) => n.name === name)?.guest;
  const missing = (matches.names || []).filter((n) => !n.guest);

  const confirm = async () => {
    setSaving(true);
    try {
      await onConfirm(doc.id, { add_missing_guests: addMissing });
      onClose();
    } catch {
      // The action showed the error; stay open.
    }
    setSaving(false);
  };

  const Name = ({ name }) => {
    const guest = guestOf(name);
    return guest
      ? <span className="text-ink">{guest.name}{guest.name !== name && <span className="text-sm text-tone-500"> (“{name}”)</span>}</span>
      : <span className="text-amber-800">{name} <span className="text-sm">· not on the guest list</span></span>;
  };

  return (
    <TwoPaneDialog
      open
      title={doc.original_name}
      subtitle={finished ? 'Already added to your plan' : `${KIND_NAMES[fields.kind]}: nothing is added until you confirm`}
      sections={sections}
      active={section}
      onSelect={setSection}
      onClose={onClose}
      footer={finished ? <Button onClick={onClose}>Close</Button> : (
        <>
          <Button onClick={() => { onReject(doc.id); onClose(); }}>Dismiss</Button>
          <Button variant="secondary" onClick={confirm} loading={saving}>Add to the plan</Button>
        </>
      )}
    >
      {section === 'document' && (
        <div className="min-h-[18rem] overflow-hidden rounded-xl border border-line bg-paper">
          {!preview && <p className="p-6 text-sm text-tone-500">Loading the document…</p>}
          {preview && doc.mime === 'application/pdf' && <iframe title={doc.original_name} src={preview} className="h-[28rem] w-full" />}
          {preview && doc.mime !== 'application/pdf' && <img src={preview} alt={`Uploaded: ${doc.original_name}`} className="mx-auto max-h-[28rem] object-contain" />}
        </div>
      )}

      {section === 'names' && (
        <div className="space-y-4">
          <p className="text-sm text-tone-500">Each name in the document, and who it is on your guest list. Titles like “Aunty” or “Mr” don’t matter.</p>
          <ul className="divide-y divide-line">
            {(matches.names || []).map((n) => (
              <li key={n.name} className="flex items-center gap-2 py-2">
                {n.guest ? <CheckCircle2 className="h-4 w-4 text-positive" aria-hidden="true" /> : <UserPlus className="h-4 w-4 text-amber-700" aria-hidden="true" />}
                <Name name={n.name} />
              </li>
            ))}
          </ul>
          {missing.length > 0 && !finished && (
            <label className="flex items-start gap-3 rounded-xl border border-line p-3">
              <input type="checkbox" className="mt-1" checked={addMissing} onChange={(e) => setAddMissing(e.target.checked)} />
              <span>
                <span className="font-semibold text-ink">Add {missing.length === 1 ? 'them' : `these ${missing.length} people`} to the guest list</span>
                <span className="block text-sm text-tone-500">In a group called “Wedding team”. Otherwise they’re left out, and a run-sheet slot keeps their name in its notes.</span>
              </span>
            </label>
          )}
        </div>
      )}

      {section === 'people' && (
        <ul className="divide-y divide-line">
          {plan.people.map((p, i) => (
            <li key={i} className="py-2">
              <Name name={p.name} />
              <span className="block text-sm text-tone-500">{[p.role_label, p.side && `${p.side === 'bride' ? 'Bride’s' : 'Groom’s'} side`, p.event_name, p.phone].filter(Boolean).join(' · ')}</span>
            </li>
          ))}
        </ul>
      )}

      {section === 'rooms' && (
        <ul className="divide-y divide-line">
          {plan.rooms.map((r, i) => (
            <li key={i} className="py-2">
              <p className="font-semibold text-ink">{r.property || plan.property} · {r.room ? `Room ${r.room}` : 'Room not set'}{r.room_type && ` · ${r.room_type}`}</p>
              <p className="text-sm text-tone-500">{day(r.check_in)}–{day(r.check_out)}{r.meal_plan && ` · ${r.meal_plan}`}{r.payer && ` · paid by ${r.payer === 'couple' ? 'the couple' : r.payer}`}</p>
              <p className="text-sm">{r.guest_names.map((n, j) => <span key={n}>{j > 0 && ', '}<Name name={n} /></span>)}</p>
            </li>
          ))}
        </ul>
      )}

      {section === 'slots' && (
        <div>
          <p className="mb-2 text-sm text-tone-500">Goes on the run-sheet of <strong className="text-ink">{matches.event?.name || 'the wedding day'}</strong>{plan.event_name && matches.event?.name !== plan.event_name && ` (the document says “${plan.event_name}”)`}.</p>
          <ol className="divide-y divide-line">
            {plan.slots.map((s, i) => (
              <li key={i} className="flex gap-4 py-2">
                <span className="w-28 shrink-0 font-semibold tabular-nums text-ink">{s.start_time}{s.end_time && `–${s.end_time}`}</span>
                <span className="min-w-0">
                  <span className="text-ink">{s.title}</span>
                  <span className="block text-sm text-tone-500">{[s.person_name && (guestOf(s.person_name)?.name || s.person_name), s.role_label, s.vendor_name, s.kind !== 'programme' && 'Team only'].filter(Boolean).join(' · ')}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </TwoPaneDialog>
  );
}
