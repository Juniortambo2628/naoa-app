import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarHeart, ChevronRight, Plus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import AuthLayout from '../../components/admin/AuthLayout';
import { weddingPath } from '../../utils/wedding';
import { pendingPlan, planPath } from '../../utils/planning';
import { traditionBySlug } from '../../config/traditions';

const ROLE_LABELS = { owner: 'Owner', editor: 'Editor', viewer: 'Viewer' };

function formatDate(value) {
  if (!value) return 'Date to be set';
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
}

/** After signing in on Naoa itself: choose which wedding to open. */
export default function WeddingPicker() {
  const { isAuthenticated, loading, weddings, user, account, logout } = useAuth();
  // Planners start as many weddings as they like; a couple, their one.
  const canStart = account?.type === 'planner' || !weddings.some((w) => w.role === 'owner');
  const navigate = useNavigate();
  // Came from a tradition's "Start planning": each wedding opens its wizard.
  const plan = traditionBySlug(pendingPlan() || '');

  useEffect(() => {
    if (!loading && !isAuthenticated) navigate('/sign-in', { replace: true });
    // A vendor's home is their storefront (unless they've also been invited to weddings).
    else if (!loading && account?.type === 'vendor' && !weddings.length) navigate('/storefront', { replace: true });
  }, [loading, isAuthenticated, navigate, account, weddings.length]);

  if (loading || !isAuthenticated) return null;

  return (
    <AuthLayout
      title="Your weddings"
      subtitle={weddings.length
        ? (plan
          ? `Signed in as ${user?.email}. Choose the wedding to plan ${plan.name} ceremonies for.`
          : `Signed in as ${user?.email}. Choose a wedding to open its dashboard.`)
        : `Signed in as ${user?.email}. Start your wedding, or ask a wedding’s owner to invite you.`}
      footer={(
        <div className="flex justify-between">
          <span className="flex gap-4">
            {account && <Link to="/billing" className="hover:text-body">Plan & billing</Link>}
            {account?.type === 'planner' && <Link to="/team" className="hover:text-body">Your team</Link>}
            {user?.is_superadmin && <Link to="/console" className="hover:text-body">Naoa console</Link>}
          </span>
          <button type="button" onClick={() => logout().then(() => navigate('/sign-in'))} className="hover:text-body">Sign out</button>
        </div>
      )}
    >
      <ul className="space-y-2">
        {weddings.map((w) => (
          <li key={w.id}>
            <a
              href={plan ? planPath(w.slug, plan.slug) : weddingPath(w.slug, '/admin/dashboard')}
              className="group flex items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3 hover:border-accent-soft transition-colors"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-tint text-accent">
                <CalendarHeart className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-ink">{w.name}</span>
                <span className="block text-xs text-muted">
                  {formatDate(w.event_date)} · {ROLE_LABELS[w.role] || w.role}
                  {w.status !== 'active' && ` · ${w.status}`}
                  {w.published === false && ' · not published'}
                </span>
              </span>
              <ChevronRight className="h-4 w-4 text-faint group-hover:translate-x-0.5 transition-transform" />
            </a>
          </li>
        ))}
        {canStart && (
          <li>
            <Link
              to="/new-wedding"
              className="flex items-center gap-3 rounded-2xl border border-dashed border-line-strong px-4 py-3 text-sm font-semibold text-body hover:border-accent"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-tint text-accent"><Plus className="h-5 w-5" /></span>
              {account?.type === 'planner' ? 'Start a new wedding' : 'Set up your wedding'}
            </Link>
          </li>
        )}
      </ul>
    </AuthLayout>
  );
}
