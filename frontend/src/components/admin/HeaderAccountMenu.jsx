import { CalendarHeart, Check, CreditCard, Moon, Plus, ShieldCheck, Sun, UsersRound } from 'lucide-react';
import { AccountMenu } from '@okjt/dashboard';
import { useColorMode } from '@okjt/ui';
import { useAuth } from '../../context/AuthContext';
import useRole from '../../hooks/useRole';
import { roleLabel } from '../../utils/roles';
import { weddingPath, weddingSlug } from '../../utils/wedding';

/**
 * Avatar menu in the admin header (the OKJT kit's): who is signed in, your
 * weddings (switch between them; planners start new ones), your team, plan
 * and billing, the console for Naoa staff, account-level pages (Users,
 * Settings), sign-out — plus, on small screens, the header's quick links
 * that don't fit in the bar (`compactLinks`). The account-level pages come
 * from `shell.accountLinks` (KitProviders), so the search finds them too. Signing out then takes you to
 * the wedding's public site (which, until it's published, says so).
 */
export default function HeaderAccountMenu({ compactLinks = [], links = [] }) {
  const { user, weddings, account } = useAuth();
  const { role } = useRole();
  const slug = weddingSlug();
  const { mode, toggle } = useColorMode();
  const ModeIcon = mode === 'dark' ? Sun : Moon;
  const isPlanner = account?.type === 'planner';
  const showWeddings = weddings.length > 1 || isPlanner;

  const naoaEntries = ({ itemClass }) => (
    <>
      {showWeddings && (
        <div className="border-b border-tone-100 pb-1 mb-1">
          <p className="px-4 pt-1 pb-1 text-[11px] font-semibold text-tone-400">Your Weddings</p>
          <div className="max-h-56 overflow-y-auto">
            {weddings.map((w) => (
              // A full page load: each wedding is its own app under /w/{slug}.
              <a key={w.id} href={weddingPath(w.slug, '/admin/dashboard')} role="menuitem" className={itemClass} aria-current={w.slug === slug ? 'true' : undefined}>
                <CalendarHeart className="w-4 h-4 text-accent" />
                <span className="flex-1 truncate">{w.name}</span>
                {w.slug === slug && <Check className="w-4 h-4 text-accent" />}
              </a>
            ))}
          </div>
          {isPlanner && (
            <a href="/new-wedding" role="menuitem" className={itemClass}>
              <Plus className="w-4 h-4 text-accent" />
              Start a new wedding
            </a>
          )}
        </div>
      )}

      {isPlanner && (
        <a href="/team" role="menuitem" className={itemClass}>
          <UsersRound className="w-4 h-4 text-accent" />
          Your team
        </a>
      )}
      {account && (
        // Naoa-level page (outside this wedding): a full page load.
        <a href="/billing" role="menuitem" className={`${itemClass} border-b border-tone-100 mb-1`}>
          <CreditCard className="w-4 h-4 text-accent" />
          Plan & billing
        </a>
      )}

      {user?.is_superadmin && (
        <a href="/console" role="menuitem" className={`${itemClass} border-b border-tone-100 mb-1`}>
          <ShieldCheck className="w-4 h-4 text-accent" />
          Naoa console
        </a>
      )}

      {/* Phones: the header has no room for the light/dark switch (ModeToggle). */}
      <button type="button" role="menuitem" onClick={toggle} className={`${itemClass} w-full md:hidden`}>
        <ModeIcon className="w-4 h-4 text-accent" />
        {mode === 'dark' ? 'Light mode' : 'Dark mode'}
      </button>
    </>
  );

  return <AccountMenu compactLinks={compactLinks} links={links} roleText={roleLabel(role)} extra={naoaEntries} />;
}
