import { Link, Outlet } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Lock } from 'lucide-react';
import { settingService } from '../services/api';
import { Loader, Button } from '@okjt/ui';

/** Why the API turned the wedding site away (see the backend's ResolveWedding), if it did. */
const closedReason = (error) => {
  const reason = error?.response?.data?.reason;
  return ['unpublished', 'unavailable'].includes(reason) ? reason : null;
};

/**
 * The wedding's guest-facing pages, shown only when the API will serve them.
 * Until the owners publish the site, only its own signed-in people can open
 * it; everyone else sees "not published yet" (and a way in for the couple).
 */
export default function WeddingSiteGate() {
  // The same query the pages use for the wedding's public settings, so this
  // costs no extra request; a refusal isn't worth retrying.
  const { isLoading, error } = useQuery({
    queryKey: ['settings', 'public'],
    queryFn: async () => (await settingService.getPublic()).data,
    retry: (count, err) => !closedReason(err) && err?.response?.status !== 404 && count < 2,
  });

  if (isLoading) return <Loader />;
  const reason = closedReason(error);
  if (!reason) return <Outlet />;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-gradient-to-b from-[#FFF9F5] to-[#F8E8E0] p-6 text-center">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="max-w-md">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-white text-[#A67B5B] shadow-sm"><Lock className="h-6 w-6" aria-hidden="true" /></div>
        <h1 className="mt-6 !font-serif !text-3xl !text-[#4A3F35]">
          {reason === 'unpublished' ? 'This wedding website isn’t published yet' : 'This wedding website isn’t available'}
        </h1>
        <p className="mt-3 text-stone-600">
          {reason === 'unpublished'
            ? 'The couple is still getting it ready — please check back soon.'
            : 'It isn’t open right now. Please check with the couple.'}
        </p>
        <div className="mt-8 flex flex-col items-center gap-3">
          <Button as={Link} to="/admin" variant="secondary">Are you the couple? Sign in to preview</Button>
          <a href="/" className="text-sm text-stone-500 hover:text-[#4A3F35] hover:underline">Plan your own wedding with Naoa</a>
        </div>
      </motion.div>
    </main>
  );
}
