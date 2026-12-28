import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { RotateCcw, Trash2 } from 'lucide-react';
import { Badge } from '@okjt/ui';
import { AdminModal, EmptyState, useAdminAction } from '@okjt/dashboard';
import { PickRow } from '../components/admin/Page';
import PhotoKeepForm from '../components/admin/PhotoKeepForm';
import { galleryService, getAssetUrl } from '../services/api';
import { formatDay } from '@okjt/ui/helpers';

const longDate = (iso) => formatDay(iso, { month: 'long' });
const INVALIDATE = [['gallery'], ['gallery', 'removal-requests']];

/**
 * "Remove this photo of me / my child" requests (plan §4.10), a list of the
 * photo gallery's page. Each photo is already hidden; pick a request and the
 * bar removes the photo, or puts it back with a reason, before the deadline.
 *
 * @returns {{ open: object[], selection: object|null, view: JSX.Element }}
 */
export default function usePhotoTakedowns(onChange) {
  const { data = [], isLoading } = useQuery({
    queryKey: ['gallery', 'removal-requests'],
    queryFn: async () => (await galleryService.getRemovalRequests()).data,
  });
  const [pickedId, setPickedId] = useState(null);
  const [keeping, setKeeping] = useState(null);
  const settled = () => { setPickedId(null); setKeeping(null); onChange(); };

  const remove = useAdminAction((id) => galleryService.resolveRemoval(id, { action: 'remove' }), {
    confirm: 'Remove this photo for good? This can’t be undone.',
    success: 'Photo removed', error: 'Could not remove the photo.', invalidate: INVALIDATE, onSuccess: settled,
  });
  const keep = useAdminAction((id, outcome) => galleryService.resolveRemoval(id, { action: 'keep', outcome }), {
    key: () => 'keep', success: 'Photo put back', error: 'Could not put the photo back.', invalidate: INVALIDATE, onSuccess: settled,
  });

  const open = data.filter((r) => r.status === 'open');
  const picked = open.find((r) => r.id === pickedId);

  return {
    open,
    selection: picked ? {
      label: `${picked.name}’s request`,
      onClear: () => setPickedId(null),
      actions: [
        { id: 'keep', label: 'Put It Back', icon: RotateCcw, onClick: () => setKeeping(picked) },
        { id: 'remove', label: 'Remove Photo', icon: Trash2, variant: 'danger', action: remove, args: [picked.id] },
      ],
    } : null,
    view: (
      <>
        {isLoading ? <EmptyState loading rows={3} /> : !open.length ? <EmptyState message="Nobody has asked for a photo to be taken down" /> : (
          <>
            <p className="mb-3 text-sm text-body">These photos are hidden from your website. Remove each one, or put it back if it doesn’t show the person, by the date beside it. After that, Naoa removes it.</p>
            <ul className="divide-y divide-tone-100">
              {open.map((r) => (
                <PickRow
                  key={r.id}
                  title={r.name}
                  picked={r.id === pickedId}
                  onPick={() => setPickedId(r.id === pickedId ? null : r.id)}
                  leading={r.photo && <img src={getAssetUrl(r.photo.image_url)} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover" />}
                >
                  <p className="text-sm text-body">Says it shows {r.relation === 'my_child' ? 'their child' : 'them'}{r.photo?.uploaded_by ? `. Photo from ${r.photo.uploaded_by}` : ''}</p>
                  {r.reason && <p className="text-sm text-body [overflow-wrap:anywhere]">“{r.reason}”</p>}
                  {r.contact && <p className="text-sm text-tone-500 [overflow-wrap:anywhere]">{r.contact}</p>}
                  <Badge tone="warn" className="mt-1.5">Decide by {longDate(r.due_at)}</Badge>
                </PickRow>
              ))}
            </ul>
          </>
        )}
        <AdminModal isOpen={!!keeping} onClose={() => setKeeping(null)} title="Put the photo back">
          {keeping && <PhotoKeepForm request={keeping} saving={keep.pending} onSave={(outcome) => keep.run(keeping.id, outcome)} />}
        </AdminModal>
      </>
    ),
  };
}
