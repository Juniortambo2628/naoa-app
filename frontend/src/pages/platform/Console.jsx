import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { ArrowLeft, Loader2, Lock, Search, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { consoleService } from '../../services/api';
import SiteImages from '../../components/console/SiteImages';
import Contributions from '../../components/console/Contributions';
import Storefronts from '../../components/console/Storefronts';
import { Button, Modal, labelCase } from '@okjt/ui';

const TABS = [['overview', 'Overview'], ['accounts', 'Accounts'], ['weddings', 'Weddings'], ['payments', 'Payments'], ['site', 'Site images'], ['contributions', 'Community notes'], ['storefronts', 'Storefronts'], ['audit', 'Audit log']];
const STATUS_STYLE = { active: 'bg-green-50 text-green-700', suspended: 'bg-amber-50 text-amber-700', archived: 'bg-tone-100 text-tone-600' };
const date = (iso) => (iso ? new Date(iso).toLocaleDateString(undefined, { dateStyle: 'medium' }) : '—');
const dateTime = (iso) => (iso ? new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—');
const PLAN_NAMES = { trial: 'Trial', free: 'Free', couple: 'Couple', planner: 'Planner' };
const planName = (id) => PLAN_NAMES[id] || id;
/** A before/after value in the audit log: a plan, a list of pictures, or plain text. */
const auditValue = (v) => (Array.isArray(v) ? v.join(', ') : v && typeof v === 'object' ? v.plan : v ?? 'default');
const money = (obj = {}) => Object.entries(obj).map(([cur, n]) => `${cur} ${Number(n).toLocaleString()}`).join(' · ') || '—';

function Badge({ status }) {
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[status] || 'bg-tone-100 text-tone-600'}`}>{status}</span>;
}

function Tile({ label, value, hint }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-4">
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
      {hint && <div className="mt-1 text-xs text-muted">{hint}</div>}
    </div>
  );
}

function Pager({ meta, page, setPage }) {
  if (!meta || meta.last_page <= 1) return null;
  return (
    <div className="mt-3 flex items-center justify-end gap-3 text-sm">
      <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-full border border-line px-3 py-1 disabled:opacity-40">Previous</button>
      <span className="text-muted">Page {meta.current_page} of {meta.last_page}</span>
      <button type="button" disabled={page >= meta.last_page} onClick={() => setPage(page + 1)} className="rounded-full border border-line px-3 py-1 disabled:opacity-40">Next</button>
    </div>
  );
}

/** A small dialog asking for a reason (and, to delete, the wedding's address typed out). */
function ReasonDialog({ dialog, onClose }) {
  const [reason, setReason] = useState('');
  const [confirm, setConfirm] = useState('');
  const [extra, setExtra] = useState(dialog.initial || {});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const ready = reason.trim() && (!dialog.confirmText || confirm === dialog.confirmText);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await dialog.run({ reason: reason.trim(), confirm, ...extra });
      onClose(true);
    } catch (err) {
      setError(err.response?.data?.message || 'That didn’t work.');
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={() => onClose(false)}
      maxWidth="md"
      title={dialog.title}
      description={dialog.text}
      footer={(
        <>
          <Button type="button" onClick={() => onClose(false)}>Cancel</Button>
          <Button type="submit" form="console-reason" variant={dialog.danger ? 'danger' : 'secondary'} loading={saving} disabled={!ready}>{dialog.action}</Button>
        </>
      )}
    >
      <form id="console-reason" onSubmit={submit} className="[&>*:first-child]:mt-0">
        {dialog.fields?.(extra, setExtra)}
        {dialog.confirmText && (
          <label className="mt-4 block text-sm">
            <span className="text-body">Type <span className="font-mono font-semibold">{dialog.confirmText}</span> to confirm</span>
            <input value={confirm} onChange={(e) => setConfirm(e.target.value)} className="mt-1 w-full rounded-xl border border-line px-3 py-2" autoComplete="off" />
          </label>
        )}
        <label className="mt-4 block text-sm">
          <span className="text-body">Reason (kept in the audit log)</span>
          <input value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1 w-full rounded-xl border border-line px-3 py-2" required />
        </label>
        {error && <div role="alert" className="mt-3 text-sm text-red-600">{error}</div>}
      </form>
    </Modal>
  );
}

function Overview() {
  const { data } = useQuery({ queryKey: ['console', 'overview'], queryFn: () => consoleService.getOverview().then((r) => r.data) });
  if (!data) return <Loading />;
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Tile label="Accounts" value={data.accounts} hint={Object.entries(data.accounts_by_type || {}).map(([t, n]) => `${n} ${t}`).join(' · ')} />
      <Tile label="Weddings" value={data.weddings} hint={`${data.published} published · ${data.new_weddings_30d} new in 30 days`} />
      <Tile label="Paying accounts" value={data.paying_accounts} hint={data.billing_enabled ? 'Billing on' : 'Billing off (trial)'} />
      <Tile label="Revenue" value={money(data.revenue)} hint={`Last 30 days: ${money(data.revenue_30d)}`} />
      <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap gap-2 text-sm">
        {Object.entries(data.weddings_by_status || {}).map(([status, n]) => <span key={status} className="flex items-center gap-2"><Badge status={status} /> {n}</span>)}
      </div>
    </div>
  );
}

function Loading() {
  return <div className="flex items-center gap-2 py-8 text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>;
}

function SearchBox({ value, onChange, placeholder }) {
  return (
    <label className="relative block w-full sm:w-72">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="w-full rounded-full border border-line bg-white py-2 pl-9 pr-3 text-sm" />
    </label>
  );
}

function WeddingActions({ wedding, openDialog }) {
  const setStatus = (status, title, text) => openDialog({
    title, text, action: title,
    run: ({ reason }) => consoleService.setWeddingStatus(wedding.id, { status, reason }),
  });
  return (
    <div className="flex flex-wrap gap-2">
      {wedding.status !== 'active' && <button type="button" className="text-xs font-semibold text-accent-strong" onClick={() => setStatus('active', 'Reactivate', 'Its people and guests can use it again.')}>Reactivate</button>}
      {wedding.status === 'active' && <button type="button" className="text-xs font-semibold text-amber-700" onClick={() => setStatus('suspended', 'Suspend', 'Its people and its guests are locked out until it’s reactivated. Nothing is deleted.')}>Suspend</button>}
      {wedding.status !== 'archived' && <button type="button" className="text-xs font-semibold text-tone-600" onClick={() => setStatus('archived', 'Archive', 'The site closes for good; the data stays until deleted.')}>Archive</button>}
      <button
        type="button"
        className="text-xs font-semibold text-red-600"
        onClick={() => openDialog({
          title: 'Delete for good', danger: true, action: 'Delete wedding', confirmText: wedding.slug,
          text: `Deletes ${wedding.name} — guests, content, photos and everyone’s access to it. This can’t be undone.`,
          run: ({ reason, confirm }) => consoleService.deleteWedding(wedding.id, { reason, confirm }),
        })}
      >
        Delete
      </button>
    </div>
  );
}

function WeddingsTable({ rows, openDialog, showAccount = true }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-white">
      <table className="w-full text-left text-sm">
        <thead className="text-xs text-muted">
          <tr>
            <th className="px-4 py-3">Wedding</th>{showAccount && <th className="px-4 py-3">Account</th>}
            <th className="px-4 py-3">Status</th><th className="px-4 py-3">Date</th>
            <th className="px-4 py-3">Guests</th><th className="px-4 py-3">People</th><th className="px-4 py-3" />
          </tr>
        </thead>
        <tbody className="divide-y divide-tint">
          {rows.map((w) => (
            <tr key={w.id}>
              <td className="px-4 py-3"><div className="font-medium">{w.name}</div><div className="text-xs text-muted">/w/{w.slug}{w.published ? '' : ' · not published'}</div></td>
              {showAccount && <td className="px-4 py-3">{w.account?.name}</td>}
              <td className="px-4 py-3"><Badge status={w.status} /></td>
              <td className="whitespace-nowrap px-4 py-3">{date(w.event_date)}</td>
              <td className="px-4 py-3">{w.counts.guests}</td>
              <td className="px-4 py-3">{w.counts.collaborators}</td>
              <td className="px-4 py-3"><WeddingActions wedding={w} openDialog={openDialog} /></td>
            </tr>
          ))}
          {rows.length === 0 && <tr><td colSpan={7} className="px-4 py-6 text-center text-muted">No weddings</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

function Weddings({ openDialog }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const { data } = useQuery({
    queryKey: ['console', 'weddings', search, status, page],
    queryFn: () => consoleService.getWeddings({ search, status, page }).then((r) => r.data),
    placeholderData: (prev) => prev,
  });
  return (
    <div>
      <div className="mb-3 flex flex-col gap-2 sm:flex-row">
        <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search name or address" />
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Status" className="rounded-full border border-line bg-white px-3 py-2 text-sm">
          <option value="">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option><option value="archived">Archived</option>
        </select>
      </div>
      {data ? <WeddingsTable rows={data.data} openDialog={openDialog} /> : <Loading />}
      <Pager meta={data?.meta} page={page} setPage={setPage} />
    </div>
  );
}

function AccountDetail({ id, onClose, openDialog }) {
  const { data } = useQuery({ queryKey: ['console', 'account', id], queryFn: () => consoleService.getAccount(id).then((r) => r.data) });
  const changePlan = () => openDialog({
    title: 'Change plan', action: 'Save plan', initial: { plan: data.plan, expires_at: '' },
    text: 'For a free upgrade, a correction or a refund. Paystack isn’t charged.',
    fields: (extra, setExtra) => (
      <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <label className="block"><span>Plan</span>
          <select value={extra.plan} onChange={(e) => setExtra({ ...extra, plan: e.target.value })} className="mt-1 w-full rounded-xl border border-line px-3 py-2">
            <option value="free">Free</option><option value="couple">Couple</option><option value="planner">Planner</option>
          </select>
        </label>
        <label className="block"><span>Until (optional)</span>
          <input type="date" value={extra.expires_at} onChange={(e) => setExtra({ ...extra, expires_at: e.target.value })} className="mt-1 w-full rounded-xl border border-line px-3 py-2" />
        </label>
      </div>
    ),
    run: ({ reason, plan, expires_at: expiresAt }) => consoleService.setPlan(id, { reason, plan, expires_at: expiresAt || null }),
  });

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/20" onClick={onClose}>
      <aside className="h-full w-full max-w-2xl overflow-y-auto bg-paper p-6 shadow-xl" onClick={(e) => e.stopPropagation()} aria-label="Account">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-xs text-accent">{labelCase(data?.type)} Account</div>
            <div className="text-2xl font-semibold">{data?.name || '…'}</div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="text-muted"><X className="h-5 w-5" /></button>
        </div>
        {!data ? <Loading /> : (
          <>
            <div className="mt-4 rounded-2xl border border-line bg-white p-4 text-sm">
              <div className="flex items-center justify-between">
                <div>Plan <span className="font-semibold">{planName(data.current_plan)}</span>{data.plan_expires_at && <> until {date(data.plan_expires_at)}</>}</div>
                <button type="button" onClick={changePlan} className="text-xs font-semibold text-accent-strong">Change plan</button>
              </div>
              <div className="mt-2 text-muted">Owners: {data.owners.map((o) => `${o.name} <${o.email}>`).join(', ') || '—'}</div>
              <div className="text-muted">Created {date(data.created_at)}</div>
            </div>
            <div className="mt-6 font-semibold">Weddings</div>
            <div className="mt-2"><WeddingsTable rows={data.weddings} openDialog={openDialog} showAccount={false} /></div>
            <div className="mt-6 font-semibold">Payments</div>
            <div className="mt-2 space-y-1 text-sm">
              {data.payments.length === 0 && <div className="text-muted">None</div>}
              {data.payments.map((p) => (
                <div key={p.reference} className="flex justify-between rounded-xl bg-white px-3 py-2">
                  <span>{date(p.paid_at || p.created_at)} · {p.plan_name}</span>
                  <span>{p.currency} {p.amount.toLocaleString()} · <span className={p.status === 'success' ? 'text-green-700' : 'text-muted'}>{p.status}</span></span>
                </div>
              ))}
            </div>
          </>
        )}
      </aside>
    </div>
  );
}

function Accounts({ openDialog }) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState(null);
  const { data } = useQuery({
    queryKey: ['console', 'accounts', search, page],
    queryFn: () => consoleService.getAccounts({ search, page }).then((r) => r.data),
    placeholderData: (prev) => prev,
  });
  return (
    <div>
      <div className="mb-3"><SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search name or owner email" /></div>
      {!data ? <Loading /> : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-muted">
              <tr><th className="px-4 py-3">Account</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Plan</th><th className="px-4 py-3">Weddings</th><th className="px-4 py-3">Since</th></tr>
            </thead>
            <tbody className="divide-y divide-tint">
              {data.data.map((a) => (
                <tr key={a.id} className="cursor-pointer hover:bg-paper" onClick={() => setOpenId(a.id)}>
                  <td className="px-4 py-3"><div className="font-medium">{a.name}</div><div className="text-xs text-muted">{a.owner_email}</div></td>
                  <td className="px-4 py-3">{a.type}</td>
                  <td className="px-4 py-3">{planName(a.current_plan)}{a.plan_expires_at && <div className="text-xs text-muted">until {date(a.plan_expires_at)}</div>}</td>
                  <td className="px-4 py-3">{a.weddings_count}</td>
                  <td className="whitespace-nowrap px-4 py-3">{date(a.created_at)}</td>
                </tr>
              ))}
              {data.data.length === 0 && <tr><td colSpan={5} className="px-4 py-6 text-center text-muted">No accounts</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      <Pager meta={data?.meta} page={page} setPage={setPage} />
      {openId && <AccountDetail id={openId} onClose={() => setOpenId(null)} openDialog={openDialog} />}
    </div>
  );
}

function Payments() {
  const [page, setPage] = useState(1);
  const { data } = useQuery({ queryKey: ['console', 'payments', page], queryFn: () => consoleService.getPayments({ page }).then((r) => r.data), placeholderData: (p) => p });
  if (!data) return <Loading />;
  return (
    <div>
      <div className="overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full text-left text-sm">
          <thead className="text-xs text-muted">
            <tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Account</th><th className="px-4 py-3">Plan</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Reference</th></tr>
          </thead>
          <tbody className="divide-y divide-tint">
            {data.data.map((p) => (
              <tr key={p.reference}>
                <td className="whitespace-nowrap px-4 py-3">{dateTime(p.paid_at || p.created_at)}</td>
                <td className="px-4 py-3">{p.account?.name}</td>
                <td className="px-4 py-3">{p.plan_name}</td>
                <td className="whitespace-nowrap px-4 py-3">{p.currency} {p.amount.toLocaleString()}</td>
                <td className="px-4 py-3">{p.status}</td>
                <td className="px-4 py-3 font-mono text-xs text-muted">{p.reference}</td>
              </tr>
            ))}
            {data.data.length === 0 && <tr><td colSpan={6} className="px-4 py-6 text-center text-muted">No payments</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager meta={data.meta} page={page} setPage={setPage} />
    </div>
  );
}

function Audit() {
  const [page, setPage] = useState(1);
  const { data } = useQuery({ queryKey: ['console', 'audit', page], queryFn: () => consoleService.getAudit({ page }).then((r) => r.data), placeholderData: (p) => p });
  if (!data) return <Loading />;
  return (
    <div>
      <ul className="divide-y divide-tint rounded-2xl border border-line bg-white text-sm">
        {data.data.map((log) => (
          <li key={log.id} className="px-4 py-3">
            <div className="flex flex-wrap justify-between gap-2">
              <span><span className="font-medium">{log.action.replace('.', ' · ').replace('_', ' ')}</span> — {log.subject_label}</span>
              <span className="text-xs text-muted">{dateTime(log.at)}</span>
            </div>
            <div className="mt-1 text-xs text-muted">
              {log.by ? `${log.by.name} (${log.by.email})` : 'Unknown'}{log.details?.reason ? ` · “${log.details.reason}”` : ''}
              {log.details?.before !== undefined && ` · ${auditValue(log.details.before)} → ${auditValue(log.details.after)}`}
            </div>
          </li>
        ))}
        {data.data.length === 0 && <li className="px-4 py-6 text-center text-muted">Nothing yet</li>}
      </ul>
      <Pager meta={data.meta} page={page} setPage={setPage} />
    </div>
  );
}

/**
 * Naoa staff's console. Shows accounts, weddings, plans, payments and counts —
 * never a wedding's content, which stays private to its own people.
 */
export default function Console() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isAuthenticated, loading, user } = useAuth();
  const [tab, setTab] = useState('overview');
  const [dialog, setDialog] = useState(null);

  useEffect(() => {
    if (!loading && !isAuthenticated) navigate('/sign-in', { replace: true });
  }, [loading, isAuthenticated, navigate]);

  if (loading || !isAuthenticated) return null;
  if (!user?.is_superadmin) {
    return <div className="grid min-h-dvh place-items-center bg-paper p-6 text-soft">The console is for Naoa staff.</div>;
  }

  const closeDialog = (done) => {
    setDialog(null);
    if (done) {
      toast.success('Done — recorded in the audit log');
      queryClient.invalidateQueries({ queryKey: ['console'] });
    }
  };

  return (
    <div className="min-h-dvh bg-paper px-4 py-8 font-sans text-ink sm:px-6">
      <div className="mx-auto max-w-6xl">
        <Link to="/weddings" className="inline-flex items-center gap-2 text-sm text-muted hover:text-body"><ArrowLeft className="h-4 w-4" /> Back</Link>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
          <div className="text-3xl font-semibold tracking-tight">Naoa console</div>
          <div className="flex items-center gap-1.5 text-xs text-muted"><Lock className="h-3.5 w-3.5" /> Counts only — weddings’ guests, messages and photos stay private to them</div>
        </div>
        <nav className="mt-6 flex gap-1 overflow-x-auto border-b border-line" aria-label="Console sections">
          {TABS.map(([id, label]) => (
            <button key={id} type="button" onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined}
              className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm ${tab === id ? 'border-body font-semibold text-ink' : 'border-transparent text-muted'}`}>
              {label}
            </button>
          ))}
        </nav>
        <div className="mt-6">
          {tab === 'overview' && <Overview />}
          {tab === 'accounts' && <Accounts openDialog={setDialog} />}
          {tab === 'weddings' && <Weddings openDialog={setDialog} />}
          {tab === 'payments' && <Payments />}
          {tab === 'site' && <SiteImages />}
          {tab === 'contributions' && <Contributions />}
          {tab === 'storefronts' && <Storefronts />}
          {tab === 'audit' && <Audit />}
        </div>
      </div>
      {dialog && <ReasonDialog key={dialog.title} dialog={dialog} onClose={closeDialog} />}
    </div>
  );
}
