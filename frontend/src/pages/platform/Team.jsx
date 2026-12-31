import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { Button, Modal, confirmAction } from '@okjt/ui';
import { ArrowLeft, Copy, Loader2, UserPlus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { teamService } from '../../services/api';

const ROLES = [
  ['editor', 'Editor', 'Can change everything in the weddings they’re on'],
  ['viewer', 'Viewer', 'Can look, not change'],
  ['owner', 'Owner', 'Everything, including people and publishing'],
];
const roleName = (id) => ROLES.find(([r]) => r === id)?.[1] || id;

/** Which weddings and role: the part of the form shared by "invite" and "edit". */
function AccessFields({ value, onChange, weddings }) {
  const toggle = (id) => onChange({
    ...value,
    wedding_ids: value.wedding_ids.includes(id) ? value.wedding_ids.filter((w) => w !== id) : [...value.wedding_ids, id],
  });
  return (
    <>
      <fieldset className="mt-4">
        <legend className="text-sm text-body">Role in their weddings</legend>
        <div className="mt-2 space-y-2">
          {ROLES.map(([id, name, hint]) => (
            <label key={id} className="flex cursor-pointer items-start gap-3 rounded-xl border border-line px-3 py-2 text-sm">
              <input type="radio" name="wedding_role" checked={value.wedding_role === id} onChange={() => onChange({ ...value, wedding_role: id })} className="mt-1 accent-accent" />
              <span><span className="font-medium">{name}</span><span className="block text-xs text-muted">{hint}</span></span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="mt-4">
        <legend className="text-sm text-body">Weddings</legend>
        <label className="mt-2 flex items-center gap-3 text-sm">
          <input type="checkbox" checked={value.all_weddings} onChange={(e) => onChange({ ...value, all_weddings: e.target.checked })} className="accent-accent" />
          All weddings, including new ones
        </label>
        {!value.all_weddings && (
          <div className="mt-2 max-h-48 space-y-1 overflow-y-auto rounded-xl border border-line p-2">
            {weddings.length === 0 && <div className="px-1 py-2 text-xs text-muted">No weddings yet.</div>}
            {weddings.map((w) => (
              <label key={w.id} className="flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm hover:bg-paper">
                <input type="checkbox" checked={value.wedding_ids.includes(w.id)} onChange={() => toggle(w.id)} className="accent-accent" />
                {w.name}
              </label>
            ))}
          </div>
        )}
      </fieldset>
    </>
  );
}

function MemberDialog({ member, weddings, onClose }) {
  const editing = Boolean(member);
  const [form, setForm] = useState({ name: '', email: '' });
  const [access, setAccess] = useState({
    wedding_role: member?.wedding_role || 'editor',
    all_weddings: member ? member.all_weddings : true,
    wedding_ids: member?.wedding_ids || [],
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [link, setLink] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (editing) {
        await teamService.update(member.id, access);
        onClose(true);
      } else {
        const res = await teamService.invite({ ...form, ...access });
        if (!res.data.emailed) setLink(res.data.invite_link);
        else onClose(true);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'That didn’t work. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={() => onClose(Boolean(link))}
      sheet
      maxWidth="md"
      title={editing ? `${member.name}’s access` : 'Add to your team'}
      footer={link ? undefined : (
        <>
          <Button type="button" onClick={() => onClose(false)}>Cancel</Button>
          <Button type="submit" form="team-member" variant="secondary" loading={saving} disabled={!access.all_weddings && access.wedding_ids.length === 0 && !editing}>
            {editing ? 'Save Access' : 'Send Invitation'}
          </Button>
        </>
      )}
    >
      {link ? (
        <div className="text-sm">
          <div>The invitation email couldn’t be sent. Share this link with them instead:</div>
          <div className="mt-2 flex gap-2">
            <input readOnly value={link} className="w-full rounded-xl border border-line px-3 py-2 text-xs" aria-label="Invitation link" />
            <button type="button" onClick={() => { navigator.clipboard?.writeText(link); toast.success('Link copied'); }} className="rounded-xl border border-line px-3" aria-label="Copy link"><Copy className="h-4 w-4" /></button>
          </div>
        </div>
      ) : (
        <form id="team-member" onSubmit={submit} className="[&>*:first-child]:mt-0">
          {!editing && (
            <div className="mt-4 grid gap-3">
              <label className="block text-sm">Name
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required className="mt-1 w-full rounded-xl border border-line px-3 py-2" />
              </label>
              <label className="block text-sm">Email
                <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required className="mt-1 w-full rounded-xl border border-line px-3 py-2" />
              </label>
            </div>
          )}
          <AccessFields value={access} onChange={setAccess} weddings={weddings} />
          {error && <div role="alert" className="mt-3 text-sm text-red-600">{error}</div>}
        </form>
      )}
    </Modal>
  );
}

/** A planning business's team: who works on which of its weddings. */
export default function Team() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isAuthenticated, loading } = useAuth();
  const [dialog, setDialog] = useState(null); // { member } or { member: null } to invite
  const { data, isLoading, isError } = useQuery({
    queryKey: ['team'],
    queryFn: () => teamService.get().then((r) => r.data),
    enabled: isAuthenticated,
    retry: false,
  });

  useEffect(() => {
    if (!loading && !isAuthenticated) navigate('/sign-in', { replace: true });
  }, [loading, isAuthenticated, navigate]);

  if (loading || !isAuthenticated) return null;

  const weddingName = (id) => data?.weddings.find((w) => w.id === id)?.name;
  const remove = async (member) => {
    if (!await confirmAction({
      title: `Remove ${member.name} from your team?`,
      message: `They lose access to all of ${data.account.name}’s weddings.`,
      confirmLabel: 'Remove',
      tone: 'danger',
    })) return;
    try {
      await teamService.remove(member.id);
      toast.success(`${member.name} is no longer on your team`);
      queryClient.invalidateQueries({ queryKey: ['team'] });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Couldn’t remove them.');
    }
  };
  const closeDialog = (changed) => {
    setDialog(null);
    if (changed) queryClient.invalidateQueries({ queryKey: ['team'] });
  };

  return (
    <div className="min-h-dvh bg-paper px-4 py-8 font-sans text-ink sm:px-6">
      <div className="mx-auto max-w-3xl">
        <Link to="/weddings" className="inline-flex items-center gap-2 text-sm text-muted hover:text-body"><ArrowLeft className="h-4 w-4" /> Your weddings</Link>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-3xl font-semibold tracking-tight">Your team</div>
            {data && <div className="mt-1 text-muted">{data.account.name}</div>}
          </div>
          {data && (
            <button type="button" onClick={() => setDialog({ member: null })} className="inline-flex items-center gap-2 rounded-full bg-body px-5 py-2.5 text-sm font-semibold text-white hover:bg-ink">
              <UserPlus className="h-4 w-4" /> Add to team
            </button>
          )}
        </div>

        {isLoading && <div className="mt-10 flex items-center gap-2 text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>}
        {isError && <div className="mt-10 text-muted">Teams are for planner accounts, and only the account’s owners manage them. Couples invite helpers from each wedding’s dashboard instead.</div>}

        {data && (
          <ul className="mt-6 divide-y divide-tint rounded-3xl border border-line bg-white">
            {data.members.map((m) => (
              <li key={m.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
                <div className="flex-1">
                  <div className="font-medium">{m.name}{m.is_you && <span className="text-muted"> (you)</span>}</div>
                  <div className="text-xs text-muted">{m.email}{m.pending ? ' · invitation not accepted yet' : ''}</div>
                  <div className="mt-1 text-sm text-body">
                    {m.role === 'owner'
                      ? 'Account owner'
                      : <>{roleName(m.wedding_role)} on {m.all_weddings ? 'all weddings' : (m.wedding_ids.map(weddingName).filter(Boolean).join(', ') || 'no weddings')}</>}
                  </div>
                </div>
                {m.role === 'staff' && (
                  <div className="flex gap-3 text-sm">
                    <button type="button" onClick={() => setDialog({ member: m })} className="font-semibold text-accent-strong">Change access</button>
                    <button type="button" onClick={() => remove(m)} className="font-semibold text-red-600">Remove</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      {dialog && data && <MemberDialog member={dialog.member} weddings={data.weddings} onClose={closeDialog} />}
    </div>
  );
}
