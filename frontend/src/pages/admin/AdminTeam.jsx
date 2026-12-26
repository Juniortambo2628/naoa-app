import { useEffect, useMemo, useState } from 'react';
import { Contact, Copy, Pencil, Phone, Plus, Save, Trash2, Users } from 'lucide-react';
import { Button, labelCase } from '@okjt/ui';
import {
  AdminPageHero, AdminSummaryCards, AdminModal, EmptyState, QueryError,
  AdminInput, AdminSelect, AdminTextarea, useAdminAction, useRowSelection, useSearch,
} from '@okjt/dashboard';
import Page, { Block, PickRow } from '../../components/admin/Page';
import { useGuests, useSchedule, useWeddingTeam } from '../../hooks/useApiHooks';
import { weddingTeamService } from '../../services/api';
import SuggestionCards from '../../components/admin/plan/SuggestionCards';
import { keyPersonsText } from '../../config/team';

const VIEWS = [
  { id: 'team', label: 'Team', icon: Users, description: 'Who does what, by role' },
  { id: 'key', label: 'Key persons', icon: Contact, description: 'The contacts sheet for the day' },
];

/**
 * The Wedding Team: guests given a part in the wedding (bridal party, MC,
 * ushers, family points of contact, speeches, committee), and the
 * key-persons sheet made from it and the vendors. Editing a guest updates
 * both; phone numbers aren't shown to viewers.
 */
export default function AdminTeam() {
  const { data, isLoading, isError, error, refetch } = useWeddingTeam();
  const { searchQuery } = useSearch();
  const [view, setView] = useState('team');
  const [editing, setEditing] = useState(null); // null | 'new' | role

  const invalidate = [['wedding-team'], ['suggestions']];
  const save = useAdminAction((id, values) => (id ? weddingTeamService.update(id, values) : weddingTeamService.add(values)), {
    key: () => 'save', success: (res) => (res?.data?.added === undefined ? 'Saved' : res.data.added === 0 ? 'They’re already on the team in that role' : res.data.added === 1 ? 'Added to the team' : `${res.data.added} people added to the team`),
    error: 'Could not save.', invalidate, rethrow: true,
  });
  const remove = useAdminAction((id) => weddingTeamService.remove(id), { confirm: 'Remove them from this role?', success: 'Removed', invalidate });

  const q = (searchQuery || '').trim().toLowerCase();
  const roles = useMemo(() => (data?.roles || []).filter((r) => !q || `${r.guest?.name} ${r.label}`.toLowerCase().includes(q)), [data, q]);

  const pick = useRowSelection(view === 'team' ? roles : [], (r) => ({
    label: r.guest?.name,
    actions: [
      { id: 'edit-role', label: 'Edit', icon: Pencil, variant: 'secondary', onClick: () => setEditing(r) },
      { id: 'remove-role', label: 'Remove', icon: Trash2, variant: 'danger', action: remove, args: [r.id] },
    ],
  }));
  const [copied, setCopied] = useState(false);

  if (isLoading) return <EmptyState loading />;
  if (isError && !data) return <div className="pt-8"><QueryError what="your wedding team" error={error} onRetry={refetch} /></div>;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(keyPersonsText(data.key_persons));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard blocked: nothing to do */ }
  };

  const all = data.roles;
  const people = new Set(all.map((r) => r.guest?.id)).size;
  const cards = [
    { label: 'On the team', value: people, icon: Users, color: '#A67B5B', onClick: () => setView('team'), active: view === 'team' },
    { label: 'Bridal party', value: all.filter((r) => r.role === 'bridal_party').length, icon: Users, color: '#D4A59A' },
    { label: 'Key persons', value: data.key_persons.length, icon: Contact, color: '#8B9A7D', onClick: () => setView('key'), active: view === 'key' },
  ];

  return (
    <Page
      selection={pick.selection}
      search={view === 'team' ? 'Search the team' : undefined}
      actions={[
        { id: 'add-to-team', label: 'Add to the team', icon: Plus, variant: 'secondary', onClick: () => setEditing('new') },
        { id: 'copy-key', label: copied ? 'Copied' : 'Copy for WhatsApp', icon: Copy, readOnly: true, hidden: view !== 'key' || !data.key_persons.length, onClick: copy },
      ]}
      hero={(
        <AdminPageHero
          title="Wedding team"
          description="Who does what on the day. The key-persons sheet follows from it."
          breadcrumb="Wedding team"
        />
      )}
      summary={<AdminSummaryCards cards={cards} columns={3} />}
      panel={{ id: 'team', title: 'Wedding team', icon: Users, items: VIEWS, activeId: view, onChange: setView }}
    >
      <div>
        <SuggestionCards rules={['bridal_party_added', 'mc_added', 'speakers_added', 'ushers_added']} />
        {view === 'key' ? (
          <KeyPersons people={data.key_persons} canSeePhones={data.can_see_phones} />
        ) : all.length === 0 ? (
          <EmptyState
            icon={Users}
            message="No one on the team yet. Add your bridal party, MC and family contacts from your guest list."
            action={<Button edit icon={Plus} variant="secondary" onClick={() => setEditing('new')}>Add to the team</Button>}
          />
        ) : roles.length === 0 ? (
          <EmptyState icon={Users} message={`No one matches “${searchQuery}”.`} />
        ) : (
          Object.entries(data.groups).map(([group, label]) => {
            const rows = roles.filter((r) => r.group === group);
            if (!rows.length) return null;
            return (
              <Block key={group} title={<>{labelCase(label)} <span className="text-sm font-normal text-tone-500">{rows.length}</span></>}>
                <ul className="divide-y divide-tone-100">
                  {rows.map((r) => (
                    <PickRow
                      key={r.id}
                      title={r.guest?.name}
                      picked={pick.table.selectedId === r.id}
                      onPick={() => pick.table.onSelect(pick.table.selectedId === r.id ? null : r.id)}
                    >
                      <p className="text-sm text-tone-500">
                        {r.label}
                        {r.role === 'bridal_party' && r.side && <> · {r.side === 'bride' ? 'Bride’s side' : 'Groom’s side'}</>}
                        {r.event && <> · {r.event.name}</>}
                        {r.guest?.phone && <> · <a className="hover:underline" href={`tel:${r.guest.phone}`}>{r.guest.phone}</a></>}
                      </p>
                      {r.notes && <p className="text-sm text-tone-600">{r.notes}</p>}
                    </PickRow>
                  ))}
                </ul>
              </Block>
            );
          })
        )}
      </div>

      <RoleModal
        open={editing !== null}
        role={editing === 'new' ? null : editing}
        roleTypes={data.role_types}
        onClose={() => setEditing(null)}
        onSave={(values) => save.run(editing === 'new' ? null : editing.id, values)}
      />
    </Page>
  );
}

/** The key-persons sheet; "Copy for WhatsApp" is on the bar. */
function KeyPersons({ people, canSeePhones }) {
  if (!people.length) {
    return <EmptyState icon={Contact} message="Key persons appear here once you add an MC, family contacts or speakers to the team, or vendors to your budget." />;
  }
  return (
    <>
      {!canSeePhones && <p className="mb-2 text-sm text-tone-500">Phone numbers are shown to the couple and planners only.</p>}
      <ul className="divide-y divide-tone-100">
        {people.map((p, i) => (
          <li key={`${p.label}-${p.name}-${i}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
            <span className="w-full text-sm text-tone-500 sm:w-64">{p.label}{p.event && ` · ${p.event}`}</span>
            <span className="min-w-0 flex-1 font-semibold text-ink">{p.name}</span>
            {p.phone && <a href={`tel:${p.phone}`} className="inline-flex items-center gap-1 text-sm text-accent hover:underline"><Phone className="h-3.5 w-3.5" aria-hidden="true" />{p.phone}</a>}
          </li>
        ))}
      </ul>
    </>
  );
}

const EMPTY = { role: 'bridal_party', side: '', title: '', event_id: '', notes: '', group: '', guest_ids: [] };

/** Add guests to a role (one by one, or a whole guest group), or edit one person's role. */
function RoleModal({ open, role, roleTypes, onClose, onSave }) {
  const { data: guests = [] } = useGuests();
  const { data: events = [] } = useSchedule();
  const [form, setForm] = useState(EMPTY);
  const [find, setFind] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFind('');
    setForm(role ? { ...EMPTY, role: role.role, side: role.side || '', title: role.title || '', event_id: role.event?.id ?? '', notes: role.notes || '' } : EMPTY);
  }, [open, role]);

  const type = roleTypes.find((t) => t.key_name === form.role);
  const groups = useMemo(() => [...new Set(guests.map((g) => g.group).filter(Boolean))].sort(), [guests]);
  const matches = useMemo(() => {
    const f = find.trim().toLowerCase();
    return guests.filter((g) => !f || g.name.toLowerCase().includes(f)).slice(0, 50);
  }, [guests, find]);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const toggleGuest = (id) => setForm({ ...form, guest_ids: form.guest_ids.includes(id) ? form.guest_ids.filter((x) => x !== id) : [...form.guest_ids, id] });
  const nobody = !role && !form.guest_ids.length && !form.group;

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const values = { role: form.role, side: type?.sided ? form.side || null : null, title: form.title || null, event_id: form.event_id ? Number(form.event_id) : null, notes: form.notes || null };
      await onSave(role ? values : { ...values, guest_ids: form.guest_ids, group: form.group || null });
      onClose();
    } catch {
      // The action showed the error; keep the form open.
    }
    setSaving(false);
  };

  const titleHint = form.role === 'bridal_party' ? 'e.g. Maid of honour, Best man, Flower girl' : form.role === 'committee' ? 'e.g. Chair, Treasurer' : form.role === 'custom' ? 'Name the role' : 'Optional';

  return (
    <AdminModal isOpen={open} onClose={onClose} title={role ? `Edit ${role.guest?.name}’s role` : 'Add to the team'} size="lg">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <AdminSelect label="Role" value={form.role} onChange={set('role')}>
            {roleTypes.map((t) => <option key={t.key_name} value={t.key_name}>{t.label}</option>)}
          </AdminSelect>
          {type?.sided && (
            <AdminSelect label="Side" value={form.side} onChange={set('side')}>
              <option value="">Both / not set</option>
              <option value="bride">Bride’s side</option>
              <option value="groom">Groom’s side</option>
            </AdminSelect>
          )}
          <AdminInput label={form.role === 'custom' ? 'Role name' : 'Title'} required={form.role === 'custom'} value={form.title} onChange={set('title')} placeholder={titleHint} />
          <AdminSelect label="For" value={form.event_id} onChange={set('event_id')}>
            <option value="">The whole wedding</option>
            {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.name}</option>)}
          </AdminSelect>
        </div>

        {!role && (
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-body">Who</legend>
            {groups.length > 0 && (
              <AdminSelect label="Everyone in a guest group" value={form.group} onChange={set('group')}>
                <option value="">No group</option>
                {groups.map((g) => <option key={g} value={g}>{g}</option>)}
              </AdminSelect>
            )}
            <AdminInput label="Or pick guests" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search your guest list" />
            <ul className="max-h-56 overflow-y-auto rounded-xl border border-line">
              {matches.map((g) => (
                <li key={g.id}>
                  <label className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-tint">
                    <input type="checkbox" checked={form.guest_ids.includes(g.id)} onChange={() => toggleGuest(g.id)} />
                    <span className="text-ink">{g.name}</span>
                    {g.group && <span className="text-sm text-tone-500">{g.group}</span>}
                  </label>
                </li>
              ))}
              {!matches.length && <li className="px-3 py-2 text-sm text-tone-500">No guests match. Add them on the Guests page first.</li>}
            </ul>
            {form.guest_ids.length > 0 && <p className="text-sm text-tone-500">{form.guest_ids.length} chosen</p>}
          </fieldset>
        )}

        <AdminTextarea label="Notes" rows={2} value={form.notes} onChange={set('notes')} placeholder="e.g. Collects the cake from the baker at 10am" />
        <Button edit type="submit" variant="secondary" fullWidth loading={saving} disabled={nobody} icon={Save}>{role ? 'Save' : 'Add to the team'}</Button>
      </form>
    </AdminModal>
  );
}
