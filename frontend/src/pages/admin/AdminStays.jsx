import { useMemo, useState } from 'react';
import { BedDouble, Copy, Download, Hotel, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { Button } from '@okjt/ui';
import {
  AdminPageHero, AdminSummaryCards, AdminModal, EmptyState, QueryError,
  AdminInput, AdminSelect, AdminTextarea, useAdminAction, useRowSelection, useSearch,
} from '@okjt/dashboard';
import Page, { Notice, PickRow } from '../../components/admin/Page';
import { useGuestStays, useGuests } from '../../hooks/useApiHooks';
import { stayService } from '../../services/api';
import { formatMoney } from '../../config/budget';
import { MEAL_PLANS, PAYERS, roomListText } from '../../config/stays';
import SuggestionCards from '../../components/admin/plan/SuggestionCards';
import { TwoPaneForm, FieldError } from '@okjt/dashboard';

const day = (d) => new Date(`${d}T00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

/** Group stays into rooms: the same property, room and dates is one shared room. */
const roomsOf = (stays) => {
  const rooms = new Map();
  stays.forEach((s) => {
    const key = s.room ? `${s.room.toLowerCase()}|${s.check_in}|${s.check_out}` : `stay-${s.id}`;
    rooms.set(key, [...(rooms.get(key) || []), s]);
  });
  return [...rooms.values()];
};

/**
 * Guest stays: who sleeps where, as the planner arranges it. Several stays
 * per guest, guests sharing a room, meal plan and who pays. Each property
 * has a room list to download or copy for the hotel or venue; couple-paid
 * rooms go on the budget by themselves.
 */
export default function AdminStays() {
  const { data, isLoading, isError, error, refetch } = useGuestStays();
  const { searchQuery } = useSearch();
  const [property, setProperty] = useState(null);
  const [editing, setEditing] = useState(null); // null | 'new' | stay
  const [copied, setCopied] = useState(false);

  const invalidate = [['stays'], ['budget'], ['suggestions'], ['plan-calendar']];
  const save = useAdminAction((id, values) => (id ? stayService.update(id, values) : stayService.add(values)), {
    key: () => 'save', success: 'Saved', error: 'Could not save the stay.', invalidate, rethrow: true,
  });
  const remove = useAdminAction((id) => stayService.remove(id), { confirm: 'Remove this stay?', success: 'Removed', invalidate });

  const properties = useMemo(() => data?.properties || [], [data]);
  const current = properties.find((p) => p.property === property)?.property || properties[0]?.property || null;
  const q = (searchQuery || '').trim().toLowerCase();
  const stays = useMemo(() => (data?.stays || []).filter((s) => s.property.trim().toLowerCase() === (current || '').toLowerCase()
    && (!q || `${s.guest?.name} ${s.room || ''}`.toLowerCase().includes(q))), [data, current, q]);

  const [showReported, setShowReported] = useState(false);
  const pick = useRowSelection(stays, (s) => ({
    label: `${s.guest?.name}’s stay`,
    actions: [
      { id: 'edit-stay', label: 'Edit', icon: Pencil, variant: 'secondary', onClick: () => setEditing(s) },
      { id: 'remove-stay', label: 'Remove', icon: Trash2, variant: 'danger', action: remove, args: [s.id] },
    ],
  }));

  if (isLoading) return <EmptyState loading />;
  if (isError && !data) return <div className="pt-8"><QueryError what="guest stays" error={error} onRetry={refetch} /></div>;

  const allGuests = new Set((data.stays || []).map((s) => s.guest?.id)).size;
  const coupleCost = properties.reduce((sum, p) => sum + (p.couple_cost || 0), 0);
  const cards = [
    { label: 'Guests with a room', value: allGuests, icon: BedDouble, color: '#A67B5B' },
    { label: 'Places to stay', value: properties.length, icon: Hotel, color: '#D4A59A' },
    { label: 'Rooms you’re paying for', value: coupleCost ? formatMoney(coupleCost, 'KES') : '—', icon: BedDouble, color: '#8B9A7D', hint: coupleCost ? 'On your budget' : '' },
  ];

  const download = async () => {
    const res = await stayService.downloadRoomList(current);
    const url = URL.createObjectURL(res.data instanceof Blob ? res.data : new Blob([res.data], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `room-list-${current.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };
  const copy = async () => {
    try {
      const res = await stayService.getRoomList(current);
      await navigator.clipboard.writeText(roomListText(current, res.data.rooms));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard blocked */ }
  };

  return (
    <Page
      title="Places to stay"
      card={{ title: current }}
      selection={pick.selection}
      search="Search guests or rooms"
      actions={[
        { id: 'add-stay', label: 'Add a stay', icon: Plus, variant: 'secondary', onClick: () => setEditing('new') },
        { id: 'download-rooms', label: 'Room list', icon: Download, readOnly: true, hidden: !properties.length, onClick: download },
        { id: 'copy-rooms', label: copied ? 'Copied' : 'Copy for WhatsApp', icon: Copy, readOnly: true, hidden: !properties.length, onClick: copy },
      ]}
      hero={(
        <AdminPageHero
          title="Guest stays"
          description="Who sleeps where. Rooms you pay for go on the budget."
          breadcrumb="Guest stays"
        />
      )}
      summary={<AdminSummaryCards cards={cards} columns={3} />}
      panel={properties.length ? {
        id: 'stays', title: 'Places', icon: Hotel, activeId: current, onChange: setProperty,
        items: properties.map((p) => ({ id: p.property, label: p.property, icon: Hotel, description: `${p.guests} ${p.guests === 1 ? 'guest' : 'guests'} · ${p.rooms} ${p.rooms === 1 ? 'room' : 'rooms'}` })),
      } : undefined}
    >
      <div>
        <SuggestionCards rules={['room_list']} />

        {data.reported.length > 0 && (
          <Notice
            icon={Hotel}
            title={data.reported.length === 1 ? '1 guest told you where they’re staying' : `${data.reported.length} guests told you where they’re staying`}
            action={<Button size="sm" onClick={() => setShowReported(true)}>See who</Button>}
          />
        )}

        {!properties.length ? (
          <EmptyState
            icon={BedDouble}
            message="No stays yet. Add where the bridal party, family and out-of-town guests are sleeping."
            action={{ label: 'Add a stay', icon: Plus, onClick: () => setEditing('new') }}
          />
        ) : (
          !stays.length ? (
            <p className="py-6 text-center text-tone-500">No one matches “{searchQuery}”.</p>
          ) : (
            <ul className="divide-y divide-tone-200">
              {roomsOf(stays).map((room) => {
                const first = room[0];
                const rate = Math.max(0, ...room.map((s) => s.rate_per_night || 0));
                return (
                  <li key={`${first.id}`} className="py-4 first:pt-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="font-semibold text-ink">{first.room || 'Room not set'}{first.room_type && <span className="font-normal text-tone-500"> · {first.room_type}</span>}</h3>
                      <p className="text-sm text-tone-500">
                        {day(first.check_in)}–{day(first.check_out)} · {first.nights} {first.nights === 1 ? 'night' : 'nights'}
                        {first.meal_plan && <> · {MEAL_PLANS[first.meal_plan]}</>}
                        {' · '}Paid by {PAYERS[first.payer]?.toLowerCase()}
                        {rate > 0 && <> · {formatMoney(rate, 'KES')} a night</>}
                      </p>
                    </div>
                    <ul className="mt-1">
                      {room.map((s) => (
                        <PickRow
                          key={s.id}
                          className="py-2"
                          title={<span className="font-normal">{s.guest?.name}</span>}
                          picked={pick.table.selectedId === s.id}
                          onPick={() => pick.table.onSelect(pick.table.selectedId === s.id ? null : s.id)}
                        >
                          {s.notes && <p className="text-sm text-tone-500">{s.notes}</p>}
                        </PickRow>
                      ))}
                    </ul>
                  </li>
                );
              })}
            </ul>
          )
        )}
      </div>

      <AdminModal isOpen={showReported} onClose={() => setShowReported(false)} title="Guests who told you where they’re staying">
        <p className="mb-3 text-sm text-tone-500">From the travel form on your wedding website. They don’t have a stay here yet.</p>
        <ul className="divide-y divide-tone-100 text-sm text-body">
          {data.reported.map((r) => <li key={r.guest.id} className="py-2">{r.guest.name}: {r.hotel}{r.check_in && ` · ${day(r.check_in)}${r.check_out ? `–${day(r.check_out)}` : ''}`}</li>)}
        </ul>
      </AdminModal>

      <StayModal
        open={editing !== null}
        stay={editing === 'new' ? null : editing}
        properties={properties.map((p) => p.property)}
        defaultProperty={current}
        onClose={() => setEditing(null)}
        onSave={(values) => save.run(editing === 'new' ? null : editing.id, values)}
      />
    </Page>
  );
}

const EMPTY = { property: '', room: '', room_type: '', meal_plan: '', check_in: '', check_out: '', payer: 'couple', rate_per_night: '', notes: '', guest_ids: [] };

/** Adding or editing a stay, in two panes (plan §5.1): who, where and when, meals and cost, then a check. */
function StayModal({ open, stay, properties, defaultProperty, onClose, onSave }) {
  const { data: guests = [] } = useGuests();
  const [find, setFind] = useState('');
  const matches = useMemo(() => {
    const f = find.trim().toLowerCase();
    return guests.filter((g) => !f || g.name.toLowerCase().includes(f)).slice(0, 50);
  }, [guests, find]);
  const names = (ids) => guests.filter((g) => ids.includes(g.id)).map((g) => g.name).join(', ');

  const initial = stay ? {
    ...EMPTY, property: stay.property, room: stay.room || '', room_type: stay.room_type || '', meal_plan: stay.meal_plan || '',
    check_in: stay.check_in, check_out: stay.check_out, payer: stay.payer, rate_per_night: stay.rate_per_night ?? '', notes: stay.notes || '',
  } : { ...EMPTY, property: defaultProperty || '' };

  const who = {
    id: 'who', label: 'Who', hint: 'Several share one room', fields: ['guest_ids'],
    intro: 'Choose several guests to put them in the same room.',
    render: ({ values, setValues, error }) => {
      const toggle = (id) => setValues((v) => ({ ...v, guest_ids: v.guest_ids.includes(id) ? v.guest_ids.filter((x) => x !== id) : [...v.guest_ids, id] }));
      return (
        <>
          <AdminInput label="Find guests" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search your guest list" />
          <ul className="max-h-72 overflow-y-auto rounded-xl border border-line">
            {matches.map((g) => (
              <li key={g.id}>
                <label className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-tint">
                  <input type="checkbox" name="guest_ids" checked={values.guest_ids.includes(g.id)} onChange={() => toggle(g.id)} />
                  <span className="text-ink">{g.name}</span>
                  {g.group && <span className="text-sm text-tone-500">{g.group}</span>}
                </label>
              </li>
            ))}
          </ul>
          {values.guest_ids.length > 0 && <p className="text-sm text-tone-500">{values.guest_ids.length} chosen: {names(values.guest_ids)}</p>}
          <FieldError message={error('guest_ids')} />
        </>
      );
    },
    summary: (v) => [['Guests', names(v.guest_ids)]],
  };

  return (
    <TwoPaneForm
      open={open}
      title={stay ? `Edit ${stay.guest?.name}’s stay` : 'Add a stay'}
      initial={initial}
      draftKey={stay ? null : 'stay-new'}
      submitLabel="Save the stay"
      onClose={onClose}
      validate={(v) => ({
        guest_ids: stay || v.guest_ids.length ? null : 'Choose at least one guest',
        property: v.property.trim() ? null : 'Say where they’re staying',
        check_in: v.check_in ? null : 'Add the check-in date',
        check_out: !v.check_out ? 'Add the check-out date' : v.check_in && v.check_out <= v.check_in ? 'Check-out must be after check-in' : null,
      })}
      onSubmit={(v) => {
        const values = {
          property: v.property.trim(), room: v.room || null, room_type: v.room_type || null, meal_plan: v.meal_plan || null,
          check_in: v.check_in, check_out: v.check_out, payer: v.payer,
          rate_per_night: v.rate_per_night === '' ? null : Number(v.rate_per_night), notes: v.notes || null,
        };
        return onSave(stay ? values : { ...values, guest_ids: v.guest_ids });
      }}
      sections={[
        ...(stay ? [] : [who]),
        {
          id: 'where', label: 'Where and when', hint: 'Place, room and nights', fields: ['property', 'room', 'room_type', 'check_in', 'check_out'],
          render: ({ field, error }) => (
            <>
              <AdminInput label="Where" required list="stay-properties" placeholder="e.g. Lake Naivasha Resort" {...field('property')} />
              <datalist id="stay-properties">{properties.map((p) => <option key={p} value={p} />)}</datalist>
              <FieldError message={error('property')} />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <AdminInput label="Room" placeholder="e.g. Room 2 (same room = sharing)" {...field('room')} />
                <AdminInput label="Room type" placeholder="e.g. Twin, Triple, Cottage" {...field('room_type')} />
                <AdminInput label="Check-in" type="date" required {...field('check_in')} />
                <AdminInput label="Check-out" type="date" required {...field('check_out')} />
              </div>
              <FieldError message={error('check_in') || error('check_out')} />
            </>
          ),
          summary: (v) => [['Where', v.property], ['Room', [v.room, v.room_type].filter(Boolean).join(' · ')], ['Nights', v.check_in && v.check_out ? `${day(v.check_in)} – ${day(v.check_out)}` : null]],
        },
        {
          id: 'cost', label: 'Meals and cost', hint: 'Meal plan, who pays', fields: ['meal_plan', 'payer', 'rate_per_night', 'notes'],
          render: ({ field }) => (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <AdminSelect label="Meal plan" {...field('meal_plan')}>
                  <option value="">Not set</option>
                  {Object.entries(MEAL_PLANS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                </AdminSelect>
                <AdminSelect label="Who pays" {...field('payer')}>
                  {Object.entries(PAYERS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                </AdminSelect>
                <AdminInput label="Rate per night (for the room)" type="number" min="0" {...field('rate_per_night')} />
              </div>
              <p className="text-xs text-tone-500">Rooms the couple pays for go on the budget: the rate times the nights, once per shared room.</p>
              <AdminTextarea label="Notes" rows={2} placeholder="e.g. Arrives late; ground floor please" {...field('notes')} />
            </>
          ),
          summary: (v) => [['Meal plan', MEAL_PLANS[v.meal_plan]], ['Paid by', PAYERS[v.payer]], ['Rate per night', v.rate_per_night !== '' ? formatMoney(Number(v.rate_per_night), 'KES') : null], ['Notes', v.notes]],
        },
      ]}
    />
  );
}
