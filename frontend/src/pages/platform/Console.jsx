import { useEffect, useLayoutEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { Archive, Building2, CreditCard, ExternalLink, Heart, Image, LayoutDashboard, Loader2, MessageSquare, Pause, Play, ScrollText, Store, Trash2, WalletCards } from 'lucide-react';
import { AdminPageHero, AdminPagination, AdminRecordTable, useGlassToolbar, useRowSelection } from '@okjt/dashboard';
import '@okjt/dashboard/toolbar-glass.css';
import { useAuth } from '../../context/AuthContext';
import { consoleService } from '../../services/api';
import Page, { Block, PickRow, Tile } from '../../components/admin/Page';
import SiteImages from '../../components/console/SiteImages';
import Contributions from '../../components/console/Contributions';
import Storefronts from '../../components/console/Storefronts';
import { Badge, Button, Modal, labelCase } from '@okjt/ui';
import { formatDay, formatDayTime } from '@okjt/ui/helpers';

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'accounts', label: 'Accounts', icon: Building2 },
  { id: 'weddings', label: 'Weddings', icon: Heart },
  { id: 'payments', label: 'Payments', icon: CreditCard },
  { id: 'site', label: 'Site Images', icon: Image },
  { id: 'contributions', label: 'Community Notes', icon: MessageSquare },
  { id: 'storefronts', label: 'Storefronts', icon: Store },
  { id: 'audit', label: 'Audit Log', icon: ScrollText },
];
const STATUS_TONE = { active: 'ok', suspended: 'wait', success: 'ok', pending: 'wait', failed: 'risk' };
const STATUS_FILTER = [['', 'All'], ['active', 'Active'], ['suspended', 'Suspended'], ['archived', 'Archived']].map(([id, label]) => ({ id, label }));
const date = (iso) => formatDay(iso, { none: '—' });
const dateTime = (iso) => formatDayTime(iso, { none: '—' });
const PLAN_NAMES = { trial: 'Trial', free: 'Free', couple: 'Couple', planner: 'Planner' };
const planName = (id) => PLAN_NAMES[id] || id;
/** A before/after value in the audit log: a plan, a list of pictures, or plain text. */
const auditValue = (v) => (Array.isArray(v) ? v.join(', ') : v && typeof v === 'object' ? v.plan : v ?? 'default');
const money = (obj = {}) => Object.entries(obj).map(([cur, n]) => `${cur} ${Number(n).toLocaleString()}`).join(' · ') || '—';

const StatusBadge = ({ status }) => <Badge tone={STATUS_TONE[status]}>{status}</Badge>;

/** A row's name with a quieter line under it. */
function Named({ name, hint }) {
  return (
    <>
      <span className="block truncate">{name}</span>
      <span className="block truncate text-xs font-normal text-muted">{hint}</span>
    </>
  );
}

function Figure({ label, value, hint }) {
  return (
    <Tile>
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
      {hint && <div className="mt-1 text-xs text-muted">{hint}</div>}
    </Tile>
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
      <Figure label="Accounts" value={data.accounts} hint={Object.entries(data.accounts_by_type || {}).map(([t, n]) => `${n} ${t}`).join(' · ')} />
      <Figure label="Weddings" value={data.weddings} hint={`${data.published} published · ${data.new_weddings_30d} new in 30 days`} />
      <Figure label="Paying accounts" value={data.paying_accounts} hint={data.billing_enabled ? 'Billing on' : 'Billing off (trial)'} />
      <Figure label="Revenue" value={money(data.revenue)} hint={`Last 30 days: ${money(data.revenue_30d)}`} />
      <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap gap-2 text-sm">
        {Object.entries(data.weddings_by_status || {}).map(([status, n]) => <span key={status} className="flex items-center gap-2"><StatusBadge status={status} /> {n}</span>)}
      </div>
    </div>
  );
}

function Loading() {
  return <div className="flex items-center gap-2 px-5 py-8 text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>;
}

const None = ({ children }) => <div className="px-5 py-10 text-center text-sm text-muted">{children}</div>;

/** What staff can do with a wedding: for the floating bar, and the account dialog's buttons. */
function weddingActions(wedding, openDialog) {
  const setStatus = (status, title, text) => () => openDialog({
    title, text, action: title,
    run: ({ reason }) => consoleService.setWeddingStatus(wedding.id, { status, reason }),
  });
  return [
    { id: 'reactivate', label: 'Reactivate', icon: Play, variant: 'secondary', hidden: wedding.status === 'active', onClick: setStatus('active', 'Reactivate', 'Its people and guests can use it again.') },
    { id: 'suspend', label: 'Suspend', icon: Pause, hidden: wedding.status !== 'active', onClick: setStatus('suspended', 'Suspend', 'Its people and its guests are locked out until it’s reactivated. Nothing is deleted.') },
    { id: 'archive', label: 'Archive', icon: Archive, hidden: wedding.status === 'archived', onClick: setStatus('archived', 'Archive', 'The site closes for good; the data stays until deleted.') },
    {
      id: 'delete', label: 'Delete', icon: Trash2, variant: 'danger',
      onClick: () => openDialog({
        title: 'Delete for good', danger: true, action: 'Delete wedding', confirmText: wedding.slug,
        text: `Deletes ${wedding.name}: guests, content, photos and everyone’s access to it. This can’t be undone.`,
        run: ({ reason, confirm }) => consoleService.deleteWedding(wedding.id, { reason, confirm }),
      }),
    },
  ].filter((action) => !action.hidden);
}

/** Changing a plan by hand; `account` needs its id and plan. */
const planDialog = (account) => ({
  title: 'Change plan', action: 'Save plan', initial: { plan: account.plan, expires_at: '' },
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
  run: ({ reason, plan, expires_at: expiresAt }) => consoleService.setPlan(account.id, { reason, plan, expires_at: expiresAt || null }),
});

/** One page of a console list, fetched while its section is open. `pageSize` is the API's, which doesn't send it. */
function useConsoleList(name, load, params, on, pageSize = 25) {
  const [page, setPage] = useState(1);
  const { data } = useQuery({
    queryKey: ['console', name, params, page],
    queryFn: () => load({ ...params, page }).then((r) => r.data),
    placeholderData: (prev) => prev,
    enabled: on,
  });
  const footer = data?.meta?.last_page > 1
    ? <AdminPagination currentPage={page} pageSize={pageSize} totalItems={data.meta.total} onPageChange={setPage} />
    : undefined;
  return { rows: data?.data, setPage, footer };
}

// Each section below gives the page its part: what's in the card, and its search, filters and picked row for the bar.

function useAccounts(on, openDialog, openAccount) {
  const [search, setSearch] = useState('');
  const { rows, setPage, footer } = useConsoleList('accounts', consoleService.getAccounts, { search }, on);
  const pick = useRowSelection(rows ?? [], (account) => ({
    label: account.name,
    actions: [
      { id: 'open', label: 'Open Account', icon: ExternalLink, variant: 'secondary', onClick: () => openAccount(account.id) },
      { id: 'plan', label: 'Change Plan', icon: WalletCards, onClick: () => openDialog(planDialog(account)) },
    ],
  }));
  return {
    card: { flush: true, footer },
    search: { placeholder: 'Search name or owner email', value: search, onChange: (v) => { setSearch(v); setPage(1); } },
    selection: pick.selection,
    children: !rows ? <Loading /> : (
      <AdminRecordTable
        {...pick.table}
        label="Accounts"
        rows={rows}
        details={false}
        empty={<None>No accounts</None>}
        columns={[
          { id: 'name', label: 'Account', primary: true, render: (a) => <Named name={a.name} hint={a.owner_email} /> },
          { id: 'plan', label: 'Plan', width: '9rem', phone: true, render: (a) => <Named name={planName(a.current_plan)} hint={a.plan_expires_at && `until ${date(a.plan_expires_at)}`} /> },
          { id: 'type', label: 'Type', width: '7rem', render: (a) => labelCase(a.type) },
          { id: 'weddings_count', label: 'Weddings', width: '7rem', align: 'right' },
          { id: 'created_at', label: 'Since', width: '8rem', render: (a) => date(a.created_at) },
        ]}
      />
    ),
  };
}

function useWeddings(on, openDialog) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const { rows, setPage, footer } = useConsoleList('weddings', consoleService.getWeddings, { search, status }, on);
  const pick = useRowSelection(rows ?? [], (wedding) => ({ label: wedding.name, actions: weddingActions(wedding, openDialog) }));
  return {
    card: { flush: true, footer },
    search: { placeholder: 'Search name or address', value: search, onChange: (v) => { setSearch(v); setPage(1); } },
    filters: { groups: [{ id: 'status', label: 'Status', value: status, options: STATUS_FILTER, onChange: (v) => { setStatus(v); setPage(1); } }] },
    selection: pick.selection,
    children: !rows ? <Loading /> : (
      <AdminRecordTable
        {...pick.table}
        label="Weddings"
        rows={rows}
        detailTitle={(w) => w.name}
        empty={<None>No weddings</None>}
        columns={[
          { id: 'name', label: 'Wedding', primary: true, render: (w) => <Named name={w.name} hint={`/w/${w.slug}${w.published ? '' : ' · not published'}`} />, detail: (w) => `/w/${w.slug}${w.published ? '' : ' (not published)'}` },
          { id: 'status', label: 'Status', width: '8.5rem', phone: true, render: (w) => <StatusBadge status={w.status} /> },
          { id: 'account', label: 'Account', width: '9rem', render: (w) => w.account?.name },
          { id: 'event_date', label: 'Date', width: '7.5rem', render: (w) => date(w.event_date) },
          { id: 'guests', label: 'Guests', width: '5.5rem', align: 'right', render: (w) => w.counts.guests },
          { id: 'people', label: 'People', width: '5.5rem', align: 'right', render: (w) => w.counts.collaborators },
        ]}
      />
    ),
  };
}

function usePayments(on) {
  const { rows, footer } = useConsoleList('payments', consoleService.getPayments, {}, on);
  return {
    card: { flush: true, footer },
    children: !rows ? <Loading /> : (
      <AdminRecordTable
        label="Payments"
        rows={rows}
        rowId={(p) => p.reference}
        detailTitle={(p) => p.reference}
        empty={<None>No payments</None>}
        columns={[
          { id: 'account', label: 'Account', primary: true, render: (p) => <Named name={p.account?.name ?? '—'} hint={dateTime(p.paid_at || p.created_at)} />, detail: (p) => p.account?.name },
          { id: 'amount', label: 'Amount', width: '8rem', align: 'right', phone: true, render: (p) => `${p.currency} ${p.amount.toLocaleString()}` },
          { id: 'plan_name', label: 'Plan', width: '7rem' },
          { id: 'status', label: 'Status', width: '8.5rem', render: (p) => <StatusBadge status={p.status} /> },
          { id: 'paid_at', label: 'Date', detailOnly: true, render: (p) => dateTime(p.paid_at || p.created_at) },
        ]}
      />
    ),
  };
}

function useAudit(on) {
  const { rows, footer } = useConsoleList('audit', consoleService.getAudit, {}, on, 50);
  return {
    card: { flush: true, footer },
    children: !rows ? <Loading /> : (
      <ul className="divide-y divide-tint text-sm">
        {rows.map((log) => (
          <li key={log.id} className="px-5 py-3">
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
        {rows.length === 0 && <li><None>Nothing yet</None></li>}
      </ul>
    ),
  };
}

/** An account's plan, owners, weddings and payments. Pick a wedding and its actions are the dialog's buttons. */
function AccountDialog({ id, hidden, onClose, openDialog }) {
  const { data } = useQuery({ queryKey: ['console', 'account', id], queryFn: () => consoleService.getAccount(id).then((r) => r.data) });
  const [pickedId, setPickedId] = useState(null);
  const picked = data?.weddings.find((w) => w.id === pickedId);
  const actions = picked
    ? weddingActions(picked, openDialog)
    : [{ id: 'plan', label: 'Change Plan', icon: WalletCards, onClick: () => openDialog(planDialog(data)) }];
  return (
    <Modal
      open={!hidden}
      onClose={onClose}
      sheet
      maxWidth="2xl"
      title={data?.name || 'Account'}
      description={data && `${labelCase(data.type)} Account`}
      footer={data && actions.map(({ id: key, label, ...action }) => <Button key={key} {...action}>{label}</Button>)}
    >
      {!data ? <Loading /> : (
        <>
          <Block>
            <div className="text-sm">
              <div>Plan <span className="font-semibold">{planName(data.current_plan)}</span>{data.plan_expires_at && <> until {date(data.plan_expires_at)}</>}</div>
              <div className="mt-2 text-muted [overflow-wrap:anywhere]">Owners: {data.owners.map((o) => `${o.name} <${o.email}>`).join(', ') || '—'}</div>
              <div className="text-muted">Created {date(data.created_at)}</div>
            </div>
          </Block>
          <Block title="Weddings">
            {data.weddings.length === 0 && <div className="text-sm text-muted">None</div>}
            <ul className="divide-y divide-tone-100 text-sm">
              {data.weddings.map((w) => (
                <PickRow key={w.id} title={w.name} picked={w.id === pickedId} onPick={() => setPickedId(w.id === pickedId ? null : w.id)} trailing={<StatusBadge status={w.status} />}>
                  <div className="text-xs text-muted">/w/{w.slug}{w.published ? '' : ' · not published'}</div>
                  <div className="text-xs text-muted">{date(w.event_date)} · {w.counts.guests} guests · {w.counts.collaborators} people</div>
                </PickRow>
              ))}
            </ul>
          </Block>
          <Block title="Payments">
            {data.payments.length === 0 && <div className="text-sm text-muted">None</div>}
            <ul className="divide-y divide-tone-100 text-sm">
              {data.payments.map((p) => (
                <li key={p.reference} className="flex flex-wrap justify-between gap-x-3 py-2">
                  <span>{date(p.paid_at || p.created_at)} · {p.plan_name}</span>
                  <span>{p.currency} {p.amount.toLocaleString()} · <span className={p.status === 'success' ? 'text-green-700' : 'text-muted'}>{p.status}</span></span>
                </li>
              ))}
            </ul>
          </Block>
        </>
      )}
    </Modal>
  );
}

function ConsolePage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState('overview');
  const [dialog, setDialog] = useState(null);
  const [accountId, setAccountId] = useState(null);

  // What the kit's DashboardShell sets for a wedding's dashboard: its colours, and no
  // sidebar for the floating bar to make room for. Before paint, so the colours don't flash.
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.add('admin-theme');
    root.style.setProperty('--okjt-sidebar-w', '0px');
    return () => {
      root.classList.remove('admin-theme');
      root.style.removeProperty('--okjt-sidebar-w');
    };
  }, []);
  useGlassToolbar();

  const accounts = useAccounts(tab === 'accounts', setDialog, setAccountId);
  const weddings = useWeddings(tab === 'weddings', setDialog);
  const payments = usePayments(tab === 'payments');
  const audit = useAudit(tab === 'audit');
  const { children, ...section } = {
    overview: { children: <Overview /> },
    accounts,
    weddings,
    payments,
    site: { children: <SiteImages /> },
    contributions: { children: <Contributions /> },
    storefronts: { children: <Storefronts /> },
    audit,
  }[tab];

  const closeDialog = (done) => {
    setDialog(null);
    if (done) {
      toast.success('Done — recorded in the audit log');
      queryClient.invalidateQueries({ queryKey: ['console'] });
    }
  };

  return (
    <div className="min-h-dvh px-4 py-6 font-sans text-ink sm:px-6" style={{ background: 'var(--naoa-page) fixed' }}>
      <div className="mx-auto max-w-6xl">
        <Page
          title="Naoa console"
          chromeHeight="3rem"
          hero={(
            <AdminPageHero
              title="Naoa console"
              description="Counts only. Weddings’ guests, messages and photos stay private to them."
              breadcrumb={[{ label: 'Your weddings', path: '/weddings' }, { label: 'Console' }]}
            />
          )}
          panel={{ id: 'console', title: 'Console', namesOnly: true, items: TABS, activeId: tab, onChange: setTab }}
          {...section}
        >
          {children}
        </Page>
      </div>
      {accountId && <AccountDialog key={accountId} id={accountId} hidden={Boolean(dialog)} onClose={() => setAccountId(null)} openDialog={setDialog} />}
      {dialog && <ReasonDialog key={dialog.title} dialog={dialog} onClose={closeDialog} />}
    </div>
  );
}

/**
 * Naoa staff's console. Shows accounts, weddings, plans, payments and counts —
 * never a wedding's content, which stays private to its own people.
 */
export default function Console() {
  const navigate = useNavigate();
  const { isAuthenticated, loading, user } = useAuth();

  useEffect(() => {
    if (!loading && !isAuthenticated) navigate('/sign-in', { replace: true });
  }, [loading, isAuthenticated, navigate]);

  if (loading || !isAuthenticated) return null;
  if (!user?.is_superadmin) {
    return <div className="grid min-h-dvh place-items-center bg-paper p-6 text-soft">The console is for Naoa staff.</div>;
  }
  return <ConsolePage />;
}
