import { useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { SignInPage } from '@okjt/dashboard';
import { useAuth } from '../../context/AuthContext';
import AuthLayout from '../../components/admin/AuthLayout';
import { weddingPath, weddingSlug } from '../../utils/wedding';
import GoogleButton from '../../components/admin/GoogleButton';

/**
 * Where to go once signed in. On a wedding's own sign-in page (/w/{slug}/admin)
 * that wedding's dashboard, if you're one of its people; on Naoa's sign-in
 * (/sign-in) back to `next` (e.g. a tradition page's community notes), else
 * your only wedding, or the list to choose from.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function destinationAfterSignIn(weddings = [], slug = weddingSlug(), next = null) {
  if (slug) {
    return weddings.some((w) => w.slug === slug)
      ? { to: '/admin/dashboard' }
      : { error: 'Your account doesn’t have access to this wedding.' };
  }
  if (safeNext(next)) return { to: next };
  return weddings.length === 1
    ? { href: weddingPath(weddings[0].slug, '/admin/dashboard') }
    : { to: '/weddings' };
}

/** Only paths on this site (never another site, "//evil.example"). */
// eslint-disable-next-line react-refresh/only-export-components
export const safeNext = (next) => typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\');

/** Signing in to Naoa: the OKJT kit's sign-in page, going on to your weddings. */
export default function AdminLogin() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const nextPath = params.get('next');
  const { isAuthenticated, weddings, logout } = useAuth();
  const inWedding = Boolean(weddingSlug());

  // Off to your wedding(s); or the reason not to (shown on the form).
  const go = (list) => {
    const next = destinationAfterSignIn(list, weddingSlug(), nextPath);
    if (next.error) return next.error;
    if (next.href) window.location.assign(next.href);
    else navigate(next.to);
    return undefined;
  };

  // Already signed in: carry on, unless this wedding isn't one of yours.
  const denied = isAuthenticated && destinationAfterSignIn(weddings, weddingSlug(), nextPath).error;
  useEffect(() => {
    if (isAuthenticated && !destinationAfterSignIn(weddings, weddingSlug(), nextPath).error) go(weddings);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  if (denied) {
    return (
      <AuthLayout
        title="No access"
        subtitle="You’re signed in, but this wedding hasn’t added you yet. Ask one of its owners to invite you."
        footer={<button type="button" onClick={logout} className="hover:text-body">Sign in as someone else</button>}
      >
        <a href="/weddings" className="inline-flex text-sm font-semibold text-body underline underline-offset-4">Go to your weddings</a>
      </AuthLayout>
    );
  }
  if (isAuthenticated) return null;

  return (
    <SignInPage
      layout={AuthLayout}
      idPrefix="admin-login"
      onSignedIn={(result) => go(result.weddings || [])}
      title="Welcome back"
      subtitle="Sign in to plan the wedding — guests, invitations, seating and everything in between."
      footer={inWedding
        ? null
        : <>New to Naoa? <Link to={safeNext(nextPath) ? `/sign-up?next=${encodeURIComponent(nextPath)}` : '/sign-up'} className="font-medium text-accent-strong hover:underline">Create an account</Link></>}
      forgotHint="Forgot it? Ask a dashboard owner to reset it."
      google={<GoogleButton />}
    />
  );
}
