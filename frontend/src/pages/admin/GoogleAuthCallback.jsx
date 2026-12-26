import { useNavigate } from 'react-router-dom';
import { GoogleCallbackPage } from '@okjt/dashboard';
import AuthLayout from '../../components/admin/AuthLayout';
import { destinationAfterSignIn } from '../admin/AdminLogin';

/**
 * Landing pad after Google OAuth: the OKJT kit's page exchanges the one-time
 * code for the usual token (or asks for the 2FA code), then on to your weddings.
 */
export default function GoogleAuthCallback() {
  const navigate = useNavigate();

  const onSignedIn = (result) => {
    const next = destinationAfterSignIn(result.weddings || []);
    if (next.error) return next.error;
    if (next.href) window.location.assign(next.href);
    else navigate(next.to, { replace: true });
    return undefined;
  };

  return <GoogleCallbackPage layout={AuthLayout} onSignedIn={onSignedIn} />;
}
