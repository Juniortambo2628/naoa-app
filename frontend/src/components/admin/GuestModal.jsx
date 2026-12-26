import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { AdminInput, AdminSelect, AdminTextarea } from '@okjt/dashboard';
import { TwoPaneForm, FieldError } from '@okjt/dashboard';

const GROUPS = { family: 'Family', friends: 'Friends', work: 'Work', other: 'Other' };
const VIA = { whatsapp: 'WhatsApp', email: 'Email' };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const blank = () => ({
  name: '', email: '', phone: '', group: 'family', invitation_via: 'whatsapp',
  plus_ones_allowed: 0, plus_ones_data: [], rsvp_message: '', dietary_notes: '',
});

/** Plus-one rows sized to the number allowed (kept rows keep what was typed). */
const resize = (rows, count) => {
  const next = rows.slice(0, count);
  while (next.length < count) next.push({ name: '', email: '', existingGuestId: null });
  return next;
};

/**
 * Adding or editing a guest, in two panes (plan §5.1): contact details, the
 * invitation and plus-ones (each can be linked to a guest already on the
 * list, so no one is counted twice), notes, then a check before saving.
 */
export default function GuestModal({ isOpen, onClose, onSave, guest, allGuests = [] }) {
  const initial = guest ? {
    name: guest.name || '', email: guest.email || '', phone: guest.phone || '', group: guest.group || 'family',
    invitation_via: guest.invitation_via || 'whatsapp', plus_ones_allowed: guest.plus_ones_allowed || 0,
    plus_ones_data: resize((guest.plus_ones || []).map((po) => ({ id: po.id, name: po.name || '', email: po.email || '', existingGuestId: null })), guest.plus_ones_allowed || 0),
    rsvp_message: guest.rsvp_message || '', dietary_notes: guest.dietary_notes || '',
  } : blank();

  return (
    <TwoPaneForm
      open={isOpen}
      title={guest ? `Edit ${guest.name}` : 'Add a guest'}
      initial={initial}
      draftKey={guest ? null : 'guest-new'}
      submitLabel="Save the guest"
      onClose={onClose}
      validate={(v) => ({
        name: v.name.trim() ? null : 'Add the guest’s name',
        email: v.email && !EMAIL.test(v.email.trim()) ? 'That email address doesn’t look right' : null,
        plus_ones_data: v.plus_ones_data.some((po) => po.email && !EMAIL.test(po.email.trim())) ? 'A plus-one’s email address doesn’t look right' : null,
      })}
      onSubmit={(v) => onSave({ ...v, plus_ones_data: v.plus_ones_data.filter((po) => po.name.trim()) })}
      sections={[
        {
          id: 'contact', label: 'Contact', hint: 'Name, phone, email', fields: ['name', 'phone', 'email', 'group'],
          render: ({ field, error }) => (
            <>
              <AdminInput label="Full name" required autoComplete="off" {...field('name')} />
              <FieldError message={error('name')} />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <AdminInput label="Phone number" type="tel" {...field('phone')} />
                <AdminInput label="Email address" type="email" {...field('email')} />
              </div>
              <FieldError message={error('email')} />
              <AdminSelect label="Group" {...field('group')}>
                {Object.entries(GROUPS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                {/* Keep a group the guest already has (e.g. "Bridal Party"). */}
                {field('group').value && !GROUPS[field('group').value] && <option value={field('group').value}>{field('group').value}</option>}
              </AdminSelect>
            </>
          ),
          summary: (v) => [['Name', v.name], ['Phone', v.phone], ['Email', v.email], ['Group', GROUPS[v.group] || v.group]],
        },
        {
          id: 'invitation', label: 'Invitation', hint: 'How, and plus-ones', fields: ['invitation_via', 'plus_ones_allowed', 'plus_ones_data'],
          render: ({ values, setValues, field, error }) => (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <AdminSelect label="Invitation goes by" {...field('invitation_via')}>
                  {Object.entries(VIA).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                </AdminSelect>
                <AdminInput
                  label="Plus-ones allowed" type="number" min="0" max="5" name="plus_ones_allowed" value={values.plus_ones_allowed}
                  onChange={(e) => {
                    const n = Math.max(0, Math.min(5, parseInt(e.target.value, 10) || 0));
                    setValues((v) => ({ ...v, plus_ones_allowed: n, plus_ones_data: resize(v.plus_ones_data, n) }));
                  }}
                />
              </div>
              {values.plus_ones_allowed > 0 && (
                <PlusOnes rows={values.plus_ones_data} guestId={guest?.id} allGuests={allGuests} onChange={(rows) => setValues((v) => ({ ...v, plus_ones_data: rows }))} />
              )}
              <FieldError message={error('plus_ones_data')} />
            </>
          ),
          summary: (v) => [
            ['Invitation by', VIA[v.invitation_via]],
            ['Plus-ones', v.plus_ones_allowed ? `${v.plus_ones_allowed}${v.plus_ones_data.some((p) => p.name) ? `: ${v.plus_ones_data.map((p) => p.name).filter(Boolean).join(', ')}` : ''}` : 'None'],
          ],
        },
        {
          id: 'notes', label: 'Notes', hint: 'Message, dietary needs', fields: ['rsvp_message', 'dietary_notes'],
          render: ({ field }) => (
            <>
              <AdminTextarea label="Dietary notes" rows={2} placeholder="Allergies, restrictions…" {...field('dietary_notes')} />
              <AdminTextarea label="RSVP message" rows={3} placeholder="The guest’s message…" {...field('rsvp_message')} />
            </>
          ),
          summary: (v) => [['Dietary notes', v.dietary_notes], ['RSVP message', v.rsvp_message]],
        },
      ]}
    />
  );
}

/** Plus-one names and emails; typing a name suggests guests already on the list to link instead of duplicating. */
function PlusOnes({ rows, guestId, allGuests, onChange }) {
  const [active, setActive] = useState(null);
  const update = (i, patch) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const used = rows.map((r) => r.existingGuestId).filter(Boolean);
  const suggestions = (text) => (!text || text.length < 2 ? [] : allGuests
    .filter((g) => g.id !== guestId && !used.includes(g.id) && g.name.toLowerCase().includes(text.toLowerCase()))
    .slice(0, 5));

  return (
    <div className="space-y-3 border-t border-line pt-4">
      <p className="flex items-center gap-2 text-sm font-medium text-body"><UserPlus className="h-4 w-4 text-accent" aria-hidden="true" />Plus-one details</p>
      {rows.map((row, i) => {
        const list = active === i ? suggestions(row.name) : [];
        return (
          <div key={i} className="space-y-2 rounded-xl bg-paper p-3">
            <p className="text-xs font-medium text-tone-500">
              Plus-one {i + 1}
              {row.existingGuestId && <span className="ml-2 rounded bg-green-100 px-1.5 py-0.5 text-[10px] text-green-800">Linked to a guest on the list</span>}
            </p>
            <div className="relative">
              <input
                type="text"
                aria-label={`Plus one ${i + 1} name`}
                placeholder="Name (type to find someone already on the list)"
                className="w-full rounded-lg border border-tone-200 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                value={row.name}
                onChange={(e) => { update(i, { name: e.target.value, existingGuestId: null }); setActive(i); }}
                onFocus={() => setActive(i)}
                onBlur={() => setTimeout(() => setActive(null), 200)}
              />
              {list.length > 0 && (
                <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-40 overflow-y-auto rounded-lg border border-tone-200 bg-solid">
                  {list.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-tone-50"
                      onMouseDown={(e) => { e.preventDefault(); update(i, { name: g.name, email: g.email || '', existingGuestId: g.id }); setActive(null); }}
                    >
                      <span className="font-medium text-body">{g.name}</span>
                      <span className="text-xs text-tone-500">{g.email || 'No email'}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <input
              type="email"
              aria-label={`Plus one ${i + 1} email`}
              placeholder="Email (optional)"
              className="w-full rounded-lg border border-tone-200 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              value={row.email}
              onChange={(e) => update(i, { email: e.target.value })}
            />
          </div>
        );
      })}
      <p className="text-xs text-tone-500">Each plus-one gets their own RSVP code.</p>
    </div>
  );
}
