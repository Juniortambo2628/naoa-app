import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { EyeOff, ExternalLink, Rocket } from 'lucide-react';
import { Button } from '@okjt/ui';
import { useAdminAction } from '@okjt/dashboard';
import useRole from '../../hooks/useRole';
import { weddingService } from '../../services/api';

/**
 * Across the top of the dashboard until the wedding's site is published:
 * only its own people can see it until then. Owners publish from here.
 */
export default function PublishBanner() {
  const { isOwner } = useRole();
  const { data: wedding } = useQuery({
    queryKey: ['wedding'],
    queryFn: () => weddingService.getCurrent().then((res) => res.data),
    staleTime: 60_000,
  });
  const publish = useAdminAction(() => weddingService.update({ published: true }), {
    role: 'owner',
    confirm: {
      title: 'Publish your wedding website?',
      message: 'Anyone with the link will be able to see your public pages. Guest details stay private to your dashboard.',
      confirmLabel: 'Publish',
    },
    success: 'Your wedding website is live',
    invalidate: [['wedding']],
  });

  if (!wedding || wedding.published) return null;

  return (
    <div role="status" className="mx-4 mt-4 flex flex-col gap-3 rounded-2xl border border-line-strong bg-surface/80 px-4 py-3 sm:mx-6 sm:flex-row sm:items-center">
      <EyeOff className="hidden h-5 w-5 shrink-0 text-accent sm:block" />
      <div className="flex-1 text-sm text-body">
        <span className="font-semibold">Your wedding website isn’t published yet.</span>{' '}
        Only you and your collaborators can see it.{isOwner ? ' Publish it when you’re ready for guests.' : ''}
      </div>
      <div className="flex gap-2">
        <Button as={Link} to="/" target="_blank" size="sm" icon={ExternalLink}>Preview</Button>
        <Button variant="secondary" size="sm" icon={Rocket} action={publish}>Publish</Button>
      </div>
    </div>
  );
}
