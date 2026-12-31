import { useEffect, useMemo, lazy, Suspense } from 'react';
import { useGlassToolbar } from '@okjt/dashboard';
import '@okjt/dashboard/toolbar-glass.css';
import { Link, Routes, Route, useNavigate } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import {
  AlertCircle, LayoutDashboard, ListTodo, Users, ChevronRight, MessageSquare, PieChart, CheckCircle,
  Armchair, Globe, Mail,
} from 'lucide-react';

import { ArtCard, Badge, Meter, Spinner } from '@okjt/ui';
import { AdminPageHero, AdminSummaryCards, EmptyState, QuickActionCards, QueryError, DashboardShell } from '@okjt/dashboard';
import Page from '../../components/admin/Page';
import RsvpProgressBar from '../../components/admin/RsvpProgressBar';

import { useAuth } from '../../context/AuthContext';
import { useGuests, useGuestDuplicates, useGiftStats, useSettings, useContent, useTasks, useBudget } from '../../hooks/useApiHooks';
import { useAddressSearch } from '../../hooks/useAddressSearch';
import { formatMoney } from '../../config/budget';
import { bucketFor } from '../../config/tasks';
import { guestStats, guestTodos, weeklyGains, weeklyTotals } from '../../utils/guests';
import { RSVP_TONES, rsvpStatus, percent, guestListLink } from '../../utils/rsvp';
import { getChosenDate, getWeddingInfo } from '../../utils/weddingInfo';
import { WEDDING_DEFAULTS } from '../../utils/weddingDefaults';
import { weddingSlug } from '../../utils/wedding';
import { formatDay } from '@okjt/ui/helpers';

// Admin sub-pages are lazy-loaded so each becomes its own chunk, keeping the
// initial admin bundle small instead of shipping every screen at once.
const AdminTestLab = lazy(() => import('./AdminTestLab'));
const SeatingChart = lazy(() => import('./SeatingChart'));
const InvitationDesigner = lazy(() => import('./InvitationDesigner'));
const GalleryManager = lazy(() => import('./GalleryManager'));
const ContentManager = lazy(() => import('./ContentManager'));
const AnalyticsCharts = lazy(() => import('./AnalyticsCharts'));
const CheckInScanner = lazy(() => import('./CheckInScanner'));
const AdminSongRequests = lazy(() => import('./AdminSongRequests'));
const AdminGuestbook = lazy(() => import('./AdminGuestbook'));
const AdminSchedule = lazy(() => import('./AdminSchedule'));
const TraditionWizard = lazy(() => import('./TraditionWizard'));
const AdminGifts = lazy(() => import('./AdminGifts'));
const AdminEmails = lazy(() => import('./AdminEmails'));
const AdminSettings = lazy(() => import('./AdminSettings'));
const AdminGuests = lazy(() => import('./AdminGuests'));
const AdminFAQ = lazy(() => import('./AdminFAQ'));
const AdminBudget = lazy(() => import('./AdminBudget'));
const AdminTeam = lazy(() => import('./AdminTeam'));
const AdminRunSheet = lazy(() => import('./AdminRunSheet'));
const AdminCalendar = lazy(() => import('./AdminCalendar'));
const AdminStays = lazy(() => import('./AdminStays'));
const AdminVendors = lazy(() => import('./AdminVendors'));
const AdminPrivacy = lazy(() => import('./AdminPrivacy'));
const AdminTasks = lazy(() => import('./AdminTasks'));
const AdminUsers = lazy(() => import('./AdminUsers'));
const AdminModules = lazy(() => import('./AdminModules'));
const AdminEnquiries = lazy(() => import('./AdminEnquiries'));
const AdminRSVPs = lazy(() => import('./AdminRSVPs'));
const AdminBackups = lazy(() => import('./AdminBackups'));

// Days (and hours on the day) until the wedding.
function countdownTo(dateStr) {
  if (!dateStr) return null;
  const [y, m, d] = dateStr.split('T')[0].split('-').map(Number);
  const target = new Date(y, m - 1, d);
  if (Number.isNaN(target.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Math.round((target - today) / 86400000);
  return { days, date: target };
}

const seeAll = (to, label = 'See all') => <Link to={to} className="text-sm font-medium text-accent hover:underline">{label}</Link>;

/** The next few to-dos. */
function NextTasks({ tasks }) {
  if (!tasks.length) return <p className="text-tone-600">Nothing on the list. <Link to="/admin/dashboard/tasks" className="text-accent hover:underline">Start with our suggested checklist</Link>.</p>;
  return (
    <ul className="divide-y divide-tone-100">
      {tasks.map((t) => {
        const overdue = bucketFor(t.due_date) === 'overdue';
        return (
          <li key={t.id} className="flex items-center justify-between gap-3 py-3">
            <span className="min-w-0 truncate font-medium text-ink">{t.title}</span>
            <span className={`shrink-0 text-sm ${overdue ? 'font-semibold text-red-600' : 'text-tone-500'}`}>
              {t.due_date ? `${overdue ? 'Overdue · ' : ''}${formatDay(t.due_date, { year: false })}` : 'No date'}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

// The drawing in Naoa's copper: the dashboard's own accent is ink.
const BIG_DAY_INKS = {
  '--okjt-art-1': 'var(--color-accent-strong)',
  '--okjt-art-2': 'color-mix(in srgb, var(--color-accent-strong) 72%, var(--color-surface))',
  '--okjt-art-3': 'var(--color-accent-soft)',
};

/** Where the budget stands. */
function BudgetGlance({ budget }) {
  const totals = budget?.summary?.totals;
  const warning = budget?.summary?.insights?.find((i) => i.tone === 'warning');
  const money = (n) => formatMoney(n, budget?.currency);
  if (!totals || !budget.items.length) {
    return <p className="text-tone-600">No costs yet. <Link to="/admin/dashboard/budget" className="text-accent hover:underline">Add the big ones first</Link>: the venue, catering and the traditional ceremony.</p>;
  }
  return (
    <>
      <Meter
        label="Budget"
        total={totals.budget ?? undefined}
        rest={totals.budget !== null ? 'Left' : undefined}
        format={money}
        parts={[
          { label: 'Paid', value: totals.paid, tone: 'ok' },
          { label: 'Still to pay', value: Math.max(0, totals.committed - totals.paid), tone: 'wait' },
        ]}
      />
      {warning && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800"><strong>{warning.title}.</strong> {warning.text}</p>}
    </>
  );
}

/** The overview: what needs doing, from live data only, a section at a time. */
function DashboardOverview() {
  const navigate = useNavigate();
  const { weddings = [] } = useAuth();
  const { data: guestsData, isLoading, isError, error, refetch } = useGuests();
  const { data: duplicateData } = useGuestDuplicates();
  const { data: giftStats } = useGiftStats();
  const { data: settings } = useSettings();
  const { data: content } = useContent();
  const { data: taskData } = useTasks();
  const { data: budget } = useBudget();

  const guests = useMemo(() => {
    const list = guestsData?.data || guestsData;
    return Array.isArray(list) ? list : [];
  }, [guestsData]);
  const stats = useMemo(() => guestStats(guests), [guests]);
  const todos = useMemo(() => guestTodos(guests, { duplicateCount: duplicateData?.duplicate_count || 0 }), [guests, duplicateData]);
  const recent = useMemo(() => guests
    .filter((g) => g.rsvp_status && g.rsvp_status !== 'pending')
    .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at))
    .slice(0, 6), [guests]);

  const info = getWeddingInfo(settings || {}, content || {});
  // Only what the couple chose: their date, venue and names, never the placeholders.
  const wedding = weddings.find((w) => w.slug === weddingSlug());
  const countdown = countdownTo(getChosenDate(settings || {}, content || {}) || wedding?.event_date);
  const venue = info.venue_name === 'Our Venue' ? '' : info.venue_name;
  const couple = info.couple_names === WEDDING_DEFAULTS.coupleNames ? '' : info.couple_names;
  const loading = isLoading && !guestsData;
  const value = (n) => (loading || isError ? '—' : n);

  const nextTasks = (taskData?.tasks || []).filter((t) => !t.completed_at).slice(0, 8);
  const bigDay = !countdown ? null
    : countdown.days > 0 ? `${countdown.days} ${countdown.days === 1 ? 'day' : 'days'} to go`
      : countdown.days === 0 ? 'Today' : 'Married!';

  // The last eight weeks, from the same list as the figures.
  const weeks = useMemo(() => {
    const replied = guests.filter((g) => g.rsvp_status && g.rsvp_status !== 'pending');
    return {
      invited: weeklyTotals(guests, (g) => g.created_at),
      confirmed: weeklyTotals(guests.filter((g) => g.rsvp_status === 'confirmed'), (g) => g.updated_at),
      replies: weeklyGains(weeklyTotals(replied, (g) => g.updated_at)),
    };
  }, [guests]);
  const chart = (values, kind) => (guests.length ? { values, kind, labels: values.map((_, i) => (i === values.length - 1 ? 'Now' : `${values.length - 1 - i} wks ago`)) } : undefined);

  const statCards = [
    { label: 'Confirmed', value: value(stats.confirmed), hint: 'Expected headcount', chart: chart(weeks.confirmed), contrast: true, onClick: () => navigate(guestListLink({ status: 'confirmed' })) },
    { label: 'Invited', value: value(stats.total), hint: `${stats.plusOnes} plus-ones`, chart: chart(weeks.invited), onClick: () => navigate(guestListLink({ status: 'all' })) },
    { label: 'Awaiting reply', value: value(stats.pending), hint: `${percent(stats.responded, stats.total)} have replied`, chart: chart(weeks.replies, 'bars') && { ...chart(weeks.replies, 'bars'), label: 'Replies each week' }, onClick: () => navigate(guestListLink({ status: 'pending' })) },
    { label: 'Gifts reserved', value: giftStats ? giftStats.claimed_gifts ?? 0 : '—', hint: giftStats?.total_gifts ? `of ${giftStats.total_gifts} gifts` : 'Registry', chart: giftStats?.reserved_at?.length ? { values: weeklyTotals(giftStats.reserved_at, (at) => at), labels: ['7 wks ago', 'Now'] } : undefined, onClick: () => navigate('/admin/dashboard/gifts') },
  ];

  const quickActions = [
    { label: 'Guest List', description: 'Add guests and send invitations', icon: Users, href: '/admin/dashboard/guests' },
    { label: 'Invitation Designer', description: 'Design what your guests receive', icon: Mail, href: '/admin/dashboard/design' },
    { label: 'Seating Plan', description: 'Decide who sits where', icon: Armchair, href: '/admin/dashboard/seating' },
    { label: 'Your Website', description: 'Change its words and photos', icon: Globe, href: '/admin/dashboard/content' },
  ];

  const sections = [
    {
      id: 'glance', label: 'At a glance', title: 'At a Glance', icon: LayoutDashboard,
      tabs: [
        {
          id: 'day',
          label: 'The big day',
          content: (
            <ArtCard
              style={BIG_DAY_INKS}
              className="!min-h-[8rem] fit:!min-h-full"
              title={bigDay || 'No date yet'}
              text={bigDay
                ? [formatDay(countdown.date, { weekday: 'long', month: 'long' }), venue].filter(Boolean).join(' · ')
                : 'Set the wedding date in Settings to see the countdown.'}
            />
          ),
        },
        {
          id: 'replies',
          label: 'RSVPs',
          content: (
            <>
              <p className="mb-3 text-sm text-body">{value(stats.responded)} of {value(stats.total)} replied</p>
              {loading ? <EmptyState loading rows={1} /> : <RsvpProgressBar stats={stats} />}
            </>
          ),
        },
        {
          id: 'budget',
          label: 'Budget',
          content: (
            <>
              <BudgetGlance budget={budget} />
              <p className="mt-4">{seeAll('/admin/dashboard/budget', 'Open budget')}</p>
            </>
          ),
        },
        {
          id: 'actions',
          label: 'Quick actions',
          content: <QuickActionCards actions={quickActions} />,
        },
      ],
    },
    {
      id: 'attention', label: 'Needs attention', title: 'Needs Attention', icon: AlertCircle, count: todos.length || undefined,
      render: () => (loading ? (
        <EmptyState loading rows={3} />
      ) : todos.length === 0 ? (
        <EmptyState icon={CheckCircle} message="All caught up. Nothing needs your attention." />
      ) : (
        <ul className="divide-y divide-tone-100">
          {todos.map((todo) => (
            <li key={todo.id}>
              <Link to={todo.to} className="-mx-2 flex items-center gap-4 rounded-lg px-2 py-3 transition-colors hover:bg-contrast/[0.03]">
                <span className="w-10 shrink-0 font-display text-2xl font-light text-ink">{todo.count}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-ink">{todo.count} {todo.label}</span>
                  <span className="block text-sm text-tone-600">{todo.hint}</span>
                </span>
                <ChevronRight className="h-4 w-4 text-tone-400" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )),
    },
    {
      id: 'todos', label: 'Next to-dos', title: 'Next on Your To-do List', icon: ListTodo, actions: seeAll('/admin/dashboard/tasks'),
      render: () => <NextTasks tasks={nextTasks} />,
    },
    {
      id: 'rsvps', label: 'Recent RSVPs', title: 'Recent RSVPs', icon: MessageSquare, actions: seeAll('/admin/dashboard/rsvps'),
      render: () => (loading ? (
        <EmptyState loading rows={4} />
      ) : recent.length === 0 ? (
        <p className="text-tone-600">No RSVPs yet.</p>
      ) : (
        <ul className="divide-y divide-tone-100">
          {recent.map((guest) => (
            <li key={guest.id}>
              <Link to={`${guestListLink({ status: 'all' })}&q=${encodeURIComponent(guest.name)}`} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-contrast/[0.03]">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-ink">{guest.name}</span>
                  <span className="block text-sm text-tone-500">{guest.updated_at ? formatDistanceToNow(new Date(guest.updated_at), { addSuffix: true }) : ''}</span>
                </span>
                <Badge tone={RSVP_TONES[guest.rsvp_status]}>{rsvpStatus(guest.rsvp_status).label}</Badge>
              </Link>
            </li>
          ))}
        </ul>
      )),
    },
  ];

  return (
    <Page
      sections={sections}
      sectionsTitle="Overview"
      actions={[
        { id: 'guests', readOnly: true, label: 'Guest List', icon: Users, variant: 'secondary', onClick: () => navigate('/admin/dashboard/guests') },
        { id: 'analytics', readOnly: true, label: 'Analytics', icon: PieChart, onClick: () => navigate('/admin/dashboard/analytics') },
        { id: 'checkin', readOnly: true, label: 'Check-In', icon: CheckCircle, onClick: () => navigate('/admin/dashboard/checkin') },
      ]}
      hero={
        <AdminPageHero
          title="Welcome Back!"
          description={couple ? `Planning ${couple}'s wedding` : "Here's what's happening with your wedding plans today."}
          breadcrumb={[{ label: 'Dashboard' }]}
        />
      }
    >
      <AdminSummaryCards variant="plain" cards={statCards} columns={4} />
      {isError && <QueryError what="your guest list" error={error} onRetry={refetch} />}

    </Page>
  );
}

// Main Dashboard Layout
/** Inside the shell, which holds the pages' search. */
function AddressSearch() {
  useAddressSearch();
  return null;
}

export default function AdminDashboard() {
  const { isAuthenticated, loading, weddings, signedOut } = useAuth();
  // The phone toolbar: the kit's glass bar (Naoa's key, so phones that went solid stay solid).
  useGlassToolbar({ storageKey: 'naoa-toolbar-solid' });
  const navigate = useNavigate();
  const slug = weddingSlug();
  const member = weddings.some((w) => w.slug === slug);

  useEffect(() => {
    // Just signed out: back to the wedding's public site. Otherwise (never
    // signed in, or not one of this wedding's people) the sign-in page explains.
    if (!loading && (!isAuthenticated || !member)) {
      navigate(signedOut ? '/' : '/admin', { replace: true });
    }
  }, [isAuthenticated, member, loading, signedOut, navigate]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center" style={{ background: 'var(--naoa-page, #FFF9F5)' }}>
        <Spinner />
      </div>
    );
  }

  if (!isAuthenticated || !member) return null;

  return (
    <DashboardShell>
      <AddressSearch />
      <Suspense fallback={<div className="flex justify-center py-20"><Spinner /></div>}>
        <Routes>
          <Route index element={<DashboardOverview />} />
          <Route path="analytics" element={<AnalyticsCharts />} />
          <Route path="checkin" element={<CheckInScanner />} />
          <Route path="guests" element={<AdminGuests />} />
          <Route path="rsvps" element={<AdminRSVPs />} />
          <Route path="seating" element={<SeatingChart />} />
          <Route path="design" element={<InvitationDesigner />} />
          <Route path="gallery" element={<GalleryManager />} />
          <Route path="content" element={<ContentManager />} />
          <Route path="modules" element={<AdminModules />} />
          <Route path="schedule" element={<AdminSchedule />} />
          <Route path="plan" element={<TraditionWizard />} />
          <Route path="gifts" element={<AdminGifts />} />
          <Route path="emails" element={<AdminEmails />} />
          <Route path="settings" element={<AdminSettings />} />
          <Route path="songs" element={<AdminSongRequests />} />
          <Route path="guestbook" element={<AdminGuestbook />} />
          <Route path="enquiries" element={<AdminEnquiries />} />
          <Route path="faqs" element={<AdminFAQ />} />
          <Route path="budget" element={<AdminBudget />} />
          <Route path="tasks" element={<AdminTasks />} />
          <Route path="team" element={<AdminTeam />} />
          <Route path="run-sheet" element={<AdminRunSheet />} />
          <Route path="calendar" element={<AdminCalendar />} />
          <Route path="stays" element={<AdminStays />} />
          <Route path="vendors" element={<AdminVendors />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="backups" element={<AdminBackups />} />
          <Route path="privacy" element={<AdminPrivacy />} />
          <Route path="test" element={<AdminTestLab />} />
          {/* Unknown admin sub-paths fall back to the overview, as before */}
          <Route path="*" element={<DashboardOverview />} />
        </Routes>
      </Suspense>
    </DashboardShell>
  );
}
