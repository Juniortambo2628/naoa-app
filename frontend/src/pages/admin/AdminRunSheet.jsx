import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CalendarClock, ClipboardList, Copy, Pencil, Plus, Printer, Save, Trash2 } from 'lucide-react';
import { Badge, Button } from '@okjt/ui';
import {
  AdminPageHero, AdminModal, EmptyState, QueryError,
  AdminInput, AdminSelect, AdminTextarea, useAdminAction, useRowSelection,
} from '@okjt/dashboard';
import Page, { Notice, PickRow } from '../../components/admin/Page';
import { useRunSheet } from '../../hooks/useApiHooks';
import { runSheetService } from '../../services/api';
import { SLOT_KINDS, runSheetText, slotTime } from '../../config/runSheet';

const niceDate = (d) => (d ? new Date(`${d}T00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : 'No date yet');

/**
 * The run-sheet: each event's slots in time order with who's on each one
 * (from the wedding team) and the vendor involved. Programme slots are the
 * guests' programme on the website too; set-up and behind-the-scenes slots
 * are the team's. Clashes with contracts or between people show as "Check"
 * cards. Share as WhatsApp text or print the programme.
 */
export default function AdminRunSheet() {
  const { data, isLoading, isError, error, refetch } = useRunSheet();
  const [eventId, setEventId] = useState(null);
  const [editing, setEditing] = useState(null); // null | 'new' | slot
  const [copied, setCopied] = useState(null);

  const invalidate = [['run-sheet'], ['schedule']];
  const save = useAdminAction((id, values) => (id ? runSheetService.update(id, values) : runSheetService.add(event.id, values)), {
    key: () => 'save', success: 'Saved', error: 'Could not save the slot.', invalidate, rethrow: true,
  });
  const remove = useAdminAction((id) => runSheetService.remove(id), { confirm: 'Remove this slot?', success: 'Removed', invalidate });
  const dismiss = useAdminAction((id) => runSheetService.dismissConflict(id), { success: 'Hidden', invalidate });

  const events = useMemo(() => data?.events || [], [data]);
  const event = events.find((e) => e.id === eventId) || events.find((e) => e.is_main) || events[0] || null;

  const pick = useRowSelection(event?.slots || [], (s) => ({
    label: s.title,
    actions: [
      { id: 'edit-slot', label: 'Edit', icon: Pencil, variant: 'secondary', onClick: () => setEditing(s) },
      { id: 'remove-slot', label: 'Remove', icon: Trash2, variant: 'danger', action: remove, args: [s.id] },
    ],
  }));

  if (isLoading) return <EmptyState loading />;
  if (isError && !data) return <div className="pt-8"><QueryError what="your run-sheet" error={error} onRetry={refetch} /></div>;

  const copy = async (team) => {
    try {
      await navigator.clipboard.writeText(runSheetText(event, event.slots, { team }));
      setCopied(team ? 'team' : 'guests');
      setTimeout(() => setCopied(null), 2000);
    } catch { /* clipboard blocked */ }
  };

  return (
    <Page
      title="Slots"
      card={{ title: event?.name, description: event && [niceDate(event.event_date), event.venue].filter(Boolean).join(' · ') }}
      selection={pick.selection}
      actions={event ? [
        { id: 'add-slot', label: 'Add a slot', icon: Plus, variant: 'secondary', onClick: () => setEditing('new') },
        { id: 'copy-team', label: copied === 'team' ? 'Copied' : 'Copy for the team', icon: Copy, readOnly: true, hidden: !event.slots.length, onClick: () => copy(true) },
        { id: 'copy-guests', label: copied === 'guests' ? 'Copied' : 'Copy the programme', icon: Copy, readOnly: true, hidden: !event.slots.length, onClick: () => copy(false) },
        { id: 'print', label: 'Print', icon: Printer, readOnly: true, onClick: () => window.print() },
      ] : []}
      hero={(
        <AdminPageHero
          title="Run-sheet"
          description="Each event hour by hour, checked against your contracts and the team."
          breadcrumb="Run-sheet"
        />
      )}
      panel={events.length ? {
        id: 'run-sheet', title: 'Events', icon: CalendarClock, activeId: event?.id, onChange: setEventId,
        items: events.map((e) => ({ id: e.id, label: e.name, icon: CalendarClock, description: `${niceDate(e.event_date)}${e.slots.length ? ` · ${e.slots.length} slots` : ''}` })),
      } : undefined}
    >
      {!event ? (
        <EmptyState icon={ClipboardList} message="Add your events on the Schedule page first; each gets its own run-sheet." />
      ) : (
        <>
          {event.conflicts.map((c) => (
            <Notice key={c.id} icon={AlertTriangle} tone="text-amber-600" title={`Check: ${c.title}`} action={<Button size="sm" action={dismiss} args={[c.id]}>I’ve seen this</Button>}>
              {c.message}
            </Notice>
          ))}

          {!event.slots.length ? (
            <EmptyState
              icon={ClipboardList}
              message="No slots yet. Start with when the vendors set up, when guests arrive and the main moments."
              action={<Button edit icon={Plus} variant="secondary" onClick={() => setEditing('new')}>Add a slot</Button>}
            />
          ) : (
            <ol className="divide-y divide-tone-100">
              {event.slots.map((s) => (
                <PickRow
                  key={s.id}
                  title={s.title}
                  picked={pick.table.selectedId === s.id}
                  onPick={() => pick.table.onSelect(pick.table.selectedId === s.id ? null : s.id)}
                  leading={<span className="w-24 shrink-0 text-sm font-semibold tabular-nums text-ink sm:w-28">{slotTime(s)}</span>}
                  trailing={s.kind !== 'programme' && <Badge>{SLOT_KINDS[s.kind]?.label}</Badge>}
                >
                  <p className="text-sm text-tone-500">
                    {[s.owner && `${s.owner.name} (${s.owner.label})`, s.vendor?.name, s.location].filter(Boolean).join(' · ') || 'No one assigned yet'}
                  </p>
                  {s.description && <p className="text-sm text-tone-600">{s.description}</p>}
                </PickRow>
              ))}
            </ol>
          )}

          <PrintableProgramme event={event} />
        </>
      )}

      <SlotModal
        open={editing !== null}
        slot={editing === 'new' ? null : editing}
        owners={data?.owners || []}
        vendors={data?.vendors || []}
        onClose={() => setEditing(null)}
        onSave={(values) => save.run(editing === 'new' ? null : editing.id, values)}
      />
    </Page>
  );
}

/** What "Print the programme" prints: the guests' programme only, plain. */
function PrintableProgramme({ event }) {
  const slots = event.slots.filter((s) => s.kind === 'programme');
  // Straight into <body>, so printing shows only this (index.css hides the rest).
  return createPortal(
    <div className="print-area" aria-hidden="true">
      <h1 style={{ fontSize: 28, marginBottom: 4, color: '#000' }}>{event.name}</h1>
      <p style={{ marginBottom: 24 }}>{[niceDate(event.event_date), event.venue].filter(Boolean).join(' · ')}</p>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <tbody>
          {slots.map((s) => (
            <tr key={s.id} style={{ borderBottom: '1px solid #ddd' }}>
              <td style={{ width: '1%', padding: '8px 24px 8px 0', whiteSpace: 'nowrap', verticalAlign: 'top', fontWeight: 600 }}>{slotTime(s)}</td>
              <td style={{ padding: '8px 0' }}>{s.title}{s.location ? ` — ${s.location}` : ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>,
    document.body,
  );
}

const EMPTY = { title: '', start_time: '', end_time: '', kind: 'programme', wedding_role_id: '', vendor_id: '', location: '', description: '' };

function SlotModal({ open, slot, owners, vendors, onClose, onSave }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!open) return;
    setForm(slot ? {
      title: slot.title, start_time: slot.start_time || '', end_time: slot.end_time || '', kind: slot.kind,
      wedding_role_id: slot.owner?.id ?? '', vendor_id: slot.vendor?.id ?? '', location: slot.location || '', description: slot.description || '',
    } : EMPTY);
  }, [open, slot]);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        title: form.title, start_time: form.start_time, end_time: form.end_time || null, kind: form.kind,
        wedding_role_id: form.wedding_role_id ? Number(form.wedding_role_id) : null, vendor_id: form.vendor_id ? Number(form.vendor_id) : null,
        location: form.location || null, description: form.description || null,
      });
      onClose();
    } catch {
      // The action showed the error; keep the form open.
    }
    setSaving(false);
  };

  return (
    <AdminModal isOpen={open} onClose={onClose} title={slot ? 'Edit slot' : 'Add a slot'} size="lg">
      <form onSubmit={submit} className="space-y-4">
        <AdminInput label="What happens" required value={form.title} onChange={set('title')} placeholder="e.g. Décor set-up, Guests arrive, Cake cutting" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <AdminInput label="Starts" type="time" required value={form.start_time} onChange={set('start_time')} />
          <AdminInput label="Ends" type="time" value={form.end_time} onChange={set('end_time')} />
          <AdminSelect label="Kind" value={form.kind} onChange={set('kind')}>
            {Object.entries(SLOT_KINDS).map(([key, k]) => <option key={key} value={key}>{k.label} ({k.hint.toLowerCase()})</option>)}
          </AdminSelect>
          <AdminInput label="Where" value={form.location} onChange={set('location')} placeholder="e.g. Main tent" />
          <AdminSelect label="Who’s on it" value={form.wedding_role_id} onChange={set('wedding_role_id')}>
            <option value="">No one yet</option>
            {owners.map((o) => <option key={o.id} value={o.id}>{o.name} ({o.label})</option>)}
          </AdminSelect>
          <AdminSelect label="Vendor" value={form.vendor_id} onChange={set('vendor_id')}>
            <option value="">None</option>
            {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
          </AdminSelect>
        </div>
        {!owners.length && <p className="-mt-2 text-xs text-tone-500">Add people on the Wedding team page to give them slots.</p>}
        <AdminTextarea label="Notes" rows={2} value={form.description} onChange={set('description')} />
        <Button edit type="submit" variant="secondary" fullWidth loading={saving} icon={Save}>Save slot</Button>
      </form>
    </AdminModal>
  );
}
