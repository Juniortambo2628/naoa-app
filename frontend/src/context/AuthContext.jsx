import { AuthProvider as KitAuthProvider, useAuth, AuthContext } from '@okjt/dashboard';
import api from '../services/api';

/**
 * What Naoa adds to the kit's sign-in state (useAuth): the weddings you can
 * open, your account, adding a wedding you just created, and signing in with
 * a token that came with your weddings (accepting an invite).
 */
function extend(value, { setUser }) {
  return {
    /** Weddings you can open: [{ id, name, slug, event_date, status, role }]. */
    weddings: value.user?.weddings || [],
    /** Your account: { id, name, type: 'couple' | 'planner' | 'vendor' }. */
    account: value.user?.account || null,
    /** A vendor's storefront in brief: { id, slug, name, status }. */
    storefront: value.user?.storefront || null,
    /** Add a wedding you just created to your list (before switching to it). */
    addWedding: (wedding) => setUser((prev) => (prev ? { ...prev, weddings: [...(prev.weddings || []), wedding] } : prev)),
    loginWithToken: (token, authUser, weddings = []) => value.loginWithToken(token, authUser, { weddings }),
  };
}

/** Who is signed in to Naoa: the OKJT kit's AuthProvider, on Naoa's API client. */
export function AuthProvider({ children }) {
  return <KitAuthProvider api={api} extend={extend}>{children}</KitAuthProvider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export { useAuth };

export default AuthContext;
