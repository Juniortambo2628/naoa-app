import { GoogleButton as KitGoogleButton } from '@okjt/dashboard';

/** "Continue with Google": the kit's button, hidden when no GOOGLE_CLIENT_ID is configured. */
export default function GoogleButton() {
  if (!import.meta.env.VITE_GOOGLE_CLIENT_ID) return null;
  return <KitGoogleButton />;
}
