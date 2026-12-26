import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, UserCheck, Clock, UserX, ScanLine, Plus, Send, Link2, ListChecks, Palette, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { eventService, invitationService } from '../../services/api';
import { useEventGuests, useGuests } from '../../hooks/useApiHooks';
import { Badge, Button } from '@okjt/ui';
import { useAdminAction, AdminPageHero, AdminSummaryCards, AdminInput, AdminModal, AdminSelect, EmptyState, useSearch } from '@okjt/dashboard';
import Page, { PickList } from '../../components/admin/Page';
import usePicks from '../../hooks/usePicks';
import EventPicker from '../../components/admin/EventPicker';
import { percent, RSVP_TONES } from '../../utils/rsvp';
import { eventInvitationLink, formatEventDate } from '../../utils/events';

const STATUS_LABELS = { pending: 'Pending', confirmed: 'Coming', declined: 'Not coming' };
const CHANNEL_LABELS = { email: 'Email', whatsapp: 'WhatsApp', sms: 'SMS', in_person: 'In person' };

/**
 * One event's own guest list (any event but the wedding day, whose list is
 * the main Guests page): who is invited, in what role, their answer for this
 * event, how they're invited, and the invitation's progress.
 */
export default function EventGuests({ event, onChangeEvent }) {
  const { data, isLoading, refetch } = useEventGuests(event.id);
  const { searchQuery } = useSearch();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(null);
  const [addOpen, setAddOpen] = useState(false);

  const guests = useMemo(() => data?.guests ?? [], [data]);
  const counts = data?.counts ?? { invited: 0, confirmed: 0, pending: 0, declined: 0, checked_in: 0 };
  const limit = data?.guest_limit ?? null;
  const shown = guests.filter((g) => !searchQuery
    || g.name.toLowerCase().includes(searchQuery.toLowerCase())
    || (g.group || '').toLowerCase().includes(searchQuery.toLowerCase())
    || (g.role || '').toLowerCase().includes(searchQuery.toLowerCase()));
  const byId = useMemo(() => Object.fromEntries(guests.map((g) => [g.id, g])), [guests]);

  const after = { invalidate: [['event-guests', event.id], ['schedule']], onSuccess: () => refetch() };
  const update = useAdminAction((guestId, change) => eventService.updateGuest(event.id, guestId, change), {
    ...after, key: (guestId) => `update-${guestId}`, error: 'Couldn’t save that change',
  });
  const remove = useAdminAction((ids) => eventService.remove(event.id, ids), {
    ...after,
    key: () => 'remove',
    confirm: (ids) => `Take ${ids.length === 1 ? byId[ids[0]]?.name : `${ids.length} guests`} off the ${event.name} list? Their plus-ones come off too.`,
    success: (res) => `${res?.data?.removed ?? 0} taken off the ${event.name} list`,
    onSuccess: () => { picks.clear(); refetch(); },
  });
  const sendEmail = useAdminAction((ids) => (ids.length === 1
    ? invitationService.send(ids[0], {}, event.id)
    : invitationService.sendBulk(ids, event.id)), {
    ...after,
    key: () => 'send',
    confirm: (ids) => `Email the ${event.name} invitation to ${ids.length === 1 ? byId[ids[0]]?.name : `${ids.length} guests`}? Guests without an email address are skipped.`,
    success: (res) => `${res?.data?.sent_count ?? 0} invitation${res?.data?.sent_count === 1 ? '' : 's'} sent`,
    error: (err) => err?.response?.data?.message || 'Couldn’t send the invitations',
  });

  const copyLink = async (guest) => {
    try {
      await navigator.clipboard.writeText(eventInvitationLink(guest.unique_code, event.id));
      toast.success(`Invitation link for ${guest.name} copied`);
    } catch {
      toast.error('Couldn’t copy — your browser blocked the clipboard');
    }
  };

  const picks = usePicks(shown, (chosen, ids) => {
    const one = chosen.length === 1 ? chosen[0] : null;
    return {
      label: one ? one.name : `${chosen.length} guests`,
      actions: [
        { id: 'edit', label: 'Edit', icon: Pencil, variant: 'secondary', hidden: !one, onClick: () => setEditing(one) },
        { id: 'email', label: 'Email invitation', icon: Send, action: sendEmail, args: [ids], hidden: !chosen.some((g) => g.email) },
        { id: 'copy', label: 'Copy link', icon: Link2, readOnly: true, hidden: !one, onClick: () => copyLink(one) },
        { id: 'remove', label: 'Remove', icon: Trash2, variant: 'danger', action: remove, args: [ids] },
      ],
    };
  });

  const cards = [
    { label: 'Invited', value: counts.invited, icon: Users, color: '#A67B5B', hint: limit ? `limit ${limit}${counts.invited >= limit ? ' reached' : ''}` : 'plus-ones included' },
    { label: 'Coming', value: counts.confirmed, icon: UserCheck, color: '#6B8E5A', hint: `${percent(counts.confirmed, counts.invited)} · headcount` },
    { label: 'Pending', value: counts.pending, icon: Clock, color: '#D4935A', hint: `${percent(counts.invited - counts.pending, counts.invited)} replied` },
    { label: 'Not coming', value: counts.declined, icon: UserX, color: '#C0756B' },
    { label: 'Checked in', value: counts.checked_in, icon: ScanLine, color: '#7D8FA6' },
  ];

  return (
    <Page
      title="Guest List"
      selection={picks.selection}
      hero={(
        <>
          <AdminPageHero
            title={event.name}
            description={[formatEventDate(event.event_date), event.venue].filter(Boolean).join(' · ')}
            breadcrumb={[{ label: 'Dashboard', path: '/admin/dashboard' }, { label: 'Guests', path: '/admin/dashboard/guests' }, { label: event.name }]}
          />
          <EventPicker value={event.id} onChange={onChangeEvent} />
        </>
      )}
      summary={<AdminSummaryCards cards={cards} columns={5} />}
      actions={[
        { id: 'add', label: 'Add guests', icon: Plus, variant: 'secondary', onClick: () => setAddOpen(true), disabled: limit !== null && counts.invited >= limit },
        { id: 'design', label: 'Design the invitation', icon: Palette, readOnly: true, onClick: () => navigate(`/admin/dashboard/design?event=${event.id}`) },
        { id: 'select-all', label: 'Select all', icon: ListChecks, onClick: () => picks.set(shown.map((g) => g.id)), hidden: shown.length === 0 },
      ]}
      search="Search this list…"
    >
        {isLoading ? (
          <EmptyState loading />
        ) : shown.length === 0 ? (
          <EmptyState
            icon={Users}
            searchQuery={searchQuery}
            message={`No one is invited to ${event.name} yet`}
            action={{ label: 'Add guests', icon: Plus, onClick: () => setAddOpen(true) }}
          />
        ) : (
          <PickList
            rows={shown}
            picks={picks}
            describe={(guest) => ({
              title: guest.name,
              trailing: <Badge tone={RSVP_TONES[guest.rsvp_status]}>{STATUS_LABELS[guest.rsvp_status]}</Badge>,
              children: (
                <>
                  <p className="text-sm text-tone-500">
                    {[guest.role, guest.parent_guest_id ? `Plus-one of ${byId[guest.parent_guest_id]?.name ?? 'a guest'}` : guest.group].filter(Boolean).join(' · ')}
                  </p>
                  <p className="text-sm text-tone-500">
                    Invitation {guest.invitation?.status ? guest.invitation.status.replace('_', ' ') : 'not sent'}{guest.invited_via ? `, by ${CHANNEL_LABELS[guest.invited_via]}` : ''}
                  </p>
                  {guest.rsvp_message && <p className="mt-1 text-sm text-body">“{guest.rsvp_message}”</p>}
                </>
              ),
            })}
          />
        )}

      <EditGuestModal
        key={editing?.id}
        guest={editing}
        event={event}
        update={update}
        onClose={() => { setEditing(null); picks.clear(); }}
      />
      <AddGuestsModal
        isOpen={addOpen}
        onClose={() => setAddOpen(false)}
        event={event}
        invitedIds={guests.map((g) => g.id)}
        onAdded={() => { refetch(); }}
      />
    </Page>
  );
}

/** A guest's part in this event: their role, their answer and how they're invited. */
function EditGuestModal({ guest, event, update, onClose }) {
  const [form, setForm] = useState({ role: guest?.role || '', rsvp_status: guest?.rsvp_status || 'pending', invited_via: guest?.invited_via || '' });
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const next = { role: form.role.trim() || null, rsvp_status: form.rsvp_status, invited_via: form.invited_via || null };
    const change = Object.fromEntries(Object.entries(next).filter(([key, value]) => value !== (guest[key] || null)));
    if (Object.keys(change).length && !(await update.run(guest.id, change))) return;
    onClose();
  };

  return (
    <AdminModal isOpen={!!guest} onClose={onClose} title={guest ? `${guest.name} at ${event.name}` : ''}>
      <form onSubmit={submit} className="space-y-4">
        <AdminInput label="Role" placeholder="e.g. Jagam, aunt" value={form.role} onChange={set('role')} />
        <AdminSelect label="Answer" value={form.rsvp_status} onChange={set('rsvp_status')}>
          {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </AdminSelect>
        <AdminSelect label="Invited by" value={form.invited_via} onChange={set('invited_via')}>
          <option value="">Not set</option>
          {Object.entries(CHANNEL_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </AdminSelect>
        <Button edit type="submit" variant="secondary" fullWidth loading={guest ? update.isPending(`update-${guest.id}`) : false}>Save</Button>
      </form>
    </AdminModal>
  );
}

/** Pick guests from the wedding's list to invite to this event. */
function AddGuestsModal({ isOpen, onClose, event, invitedIds, onAdded }) {
  const { data: allGuests = [] } = useGuests();
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('');
  const [picked, setPicked] = useState([]);
  const [role, setRole] = useState('');

  // Plus-ones come with their guest, so only guests are offered.
  const candidates = allGuests.filter((g) => !g.parent_guest_id && !invitedIds.includes(g.id));
  const groups = [...new Set(candidates.map((g) => g.group).filter(Boolean))].sort();
  const shown = candidates.filter((g) => (!group || g.group === group)
    && (!query || g.name.toLowerCase().includes(query.toLowerCase())));

  const add = useAdminAction(() => eventService.invite(event.id, picked, { role: role.trim() || null }), {
    key: () => 'add',
    invalidate: [['event-guests', event.id], ['schedule']],
    success: (res) => `${res?.data?.added ?? 0} added to ${event.name}`,
    error: (err) => err?.response?.data?.message || 'Couldn’t add those guests',
    onSuccess: () => { setPicked([]); setRole(''); onAdded(); onClose(); },
  });

  const toggle = (id) => setPicked((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  return (
    <AdminModal isOpen={isOpen} onClose={onClose} title={`Invite to ${event.name}`} size="lg">
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <AdminInput label="Search guests" value={query} onChange={(e) => setQuery(e.target.value)} />
          <AdminSelect label="Group" value={group} onChange={(e) => setGroup(e.target.value)}>
            <option value="">All groups</option>
            {groups.map((g) => <option key={g} value={g}>{g}</option>)}
          </AdminSelect>
        </div>

        <div className="flex items-center justify-between text-xs text-tone-500">
          <span>{picked.length} picked · plus-ones come along</span>
          <button
            type="button"
            className="text-accent-dark hover:underline"
            onClick={() => setPicked((ids) => [...new Set([...ids, ...shown.map((g) => g.id)])])}
          >
            Pick all shown ({shown.length})
          </button>
        </div>

        <ul className="max-h-72 divide-y divide-tone-100 overflow-y-auto rounded-xl border border-tone-200">
          {shown.length === 0 && <li className="p-4 text-center text-sm text-tone-400">Everyone here is already invited</li>}
          {shown.map((g) => (
            <li key={g.id}>
              <label className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-contrast/[0.03]">
                <input type="checkbox" checked={picked.includes(g.id)} onChange={() => toggle(g.id)} />
                <span className="flex-1 text-sm text-tone-800">{g.name}</span>
                <span className="text-xs text-tone-500">{g.group}{g.plus_ones?.length ? ` · +${g.plus_ones.length}` : ''}</span>
              </label>
            </li>
          ))}
        </ul>

        <AdminInput label="Role at this event (optional)" value={role} onChange={(e) => setRole(e.target.value)} placeholder="e.g. Paternal uncles" />

        <Button variant="secondary" fullWidth icon={Plus} action={add} disabled={picked.length === 0} onClick={() => add.run()}>
          Invite {picked.length || ''} to {event.name}
        </Button>
      </div>
    </AdminModal>
  );
}
