import { useNavigate } from 'react-router-dom';
import { AcceptInvitePage } from '@okjt/dashboard';
import { collaborationService } from '../../services/api';
import AuthLayout from '../../components/admin/AuthLayout';
import { destinationAfterSignIn } from './AdminLogin';
import { weddingSlug } from '../../utils/wedding';

/**
 * Landing page of a collaborator invitation link (the OKJT kit's): the
 * invitee chooses a password and goes straight into the dashboard.
 */
export default function AcceptInvite() {
  const navigate = useNavigate();

  // Inside a wedding: its dashboard. From a planner's team invite (no
  // wedding in the address): your only wedding, or the list.
  const onSignedIn = (result) => {
    const next = destinationAfterSignIn(result.weddings);
    if (next.href) window.location.assign(next.href);
    else navigate(next.error ? '/weddings' : next.to, { replace: true });
  };

  return (
    <AcceptInvitePage
      layout={AuthLayout}
      accept={(payload) => collaborationService.acceptInvite(payload).then((res) => res.data)}
      onSignedIn={onSignedIn}
      signInPath={weddingSlug() ? '/admin' : '/sign-in'}
      title="You're invited to help plan"
      subtitle="Choose a password to finish setting up your access to the wedding planner."
    />
  );
}
