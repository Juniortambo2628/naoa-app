import { VerifyEmailPage as KitVerifyEmailPage } from '@okjt/dashboard';
import AuthLayout from '../../components/admin/AuthLayout';

/**
 * The SPA half of email verification (/verify-email/:id/:hash): the OKJT
 * kit's page signs the freshly verified user in, then on to their weddings.
 */
export default function VerifyEmailPage() {
  return <KitVerifyEmailPage layout={AuthLayout} next="/weddings" />;
}
