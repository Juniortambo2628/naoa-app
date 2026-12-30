import { Badge, Button, SegmentedControl } from '@okjt/ui';
import { AdminModal, AdminPageHero, EmptyState, useSearch, useAdminAction, useBulkAdminAction } from '@okjt/dashboard';
import { useState, useEffect } from 'react';
import { galleryService, getAssetUrl } from '../../services/api';
import { Trash2, Eye, EyeOff, Image as ImageIcon, Crop, UserCheck, ArrowUpDown, GripVertical, ListChecks, Upload, X, Baby, Flag } from 'lucide-react';
import { Reorder } from 'framer-motion';
import Page, { Notice, PickList, PickMark } from '../../components/admin/Page';
import usePicks from '../../hooks/usePicks';
import usePhotoTakedowns from '../../hooks/usePhotoTakedowns';
import ImageUpload from '../../components/admin/ImageUpload';
import { useGallery } from '../../hooks/useApiHooks';

const POSITION_OPTIONS = ['top', 'left', 'center', 'right', 'bottom'].map((pos) => ({
  value: pos,
  label: pos.charAt(0).toUpperCase() + pos.slice(1),
}));

const VIEWS = [
  { id: 'all', label: 'All photos', icon: ImageIcon, match: () => true },
  { id: 'visible', label: 'On the website', icon: Eye, match: (item) => item.is_visible },
  { id: 'hidden', label: 'Hidden', icon: EyeOff, match: (item) => !item.is_visible },
  { id: 'guests', label: 'From guests', icon: UserCheck, match: (item) => !!item.is_guest_upload },
  // Plan §4.10: guests' photos showing children wait for the couple; a request to take one down hides it at once.
  { id: 'approval', label: 'Waiting for you', icon: Baby, match: (item) => item.hidden_reason === 'awaiting_approval' },
];

/** Why a photo isn't on the website. */
const hiddenLabel = (item) => (item.open_removal_requests ? 'Asked to remove' : item.hidden_reason === 'awaiting_approval' ? 'Shows children' : 'Hidden');

export default function GalleryManager() {
  const { data: fetchedItems, isLoading: loading, refetch: fetchGallery } = useGallery();
  const [items, setItems] = useState([]);
  const [isReordering, setIsReordering] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [uploadingFiles, setUploadingFiles] = useState([]);
  const { searchQuery } = useSearch();
  const [viewMode, setViewMode] = useState('grid');
  const [view, setView] = useState(() => (new URLSearchParams(window.location.search).get('view') === 'takedown' ? 'takedown' : 'all'));

  useEffect(() => {
    if (fetchedItems) setItems(fetchedItems);
  }, [fetchedItems]);

  const refresh = () => fetchGallery();
  const takedowns = usePhotoTakedowns(refresh);
  const settling = view === 'takedown' && !isReordering;
  const waiting = items.filter((item) => item.hidden_reason === 'awaiting_approval').length;
  const updatePhoto = useAdminAction(() => galleryService.update(editingItem.id, {
    object_position: editingItem.object_position || 'center',
  }), {
    key: () => 'edit',
    error: 'Failed to update photo',
    onSuccess: () => { setEditingItem(null); refresh(); },
  });
  const handleUpdate = (e) => {
    e.preventDefault();
    updatePhoto.run();
  };

  const addUpload = useAdminAction((url) => galleryService.create({ image_url: url, caption: '', order: -1 }), {
    error: 'Failed to add the uploaded photo',
    onSuccess: (_, __, fileId) => {
      setUploadingFiles(prev => prev.filter(f => f.id !== fileId));
      refresh();
    },
  });

  const afterBulk = () => { picks.clear(); refresh(); };
  const bulkDelete = useBulkAdminAction((id) => galleryService.delete(id), {
    confirm: (ids) => (ids.length === 1 ? 'Delete this photo?' : `Delete ${ids.length} selected photos?`),
    onSuccess: afterBulk,
  });
  const bulkShow = useBulkAdminAction((id) => galleryService.update(id, { is_visible: true }), { onSuccess: afterBulk });
  const bulkHide = useBulkAdminAction((id) => galleryService.update(id, { is_visible: false }), { onSuccess: afterBulk });

  const reorder = useAdminAction(
    () => galleryService.reorder(items.map((item, index) => ({ id: item.id, order: index }))),
    {
      key: () => 'reorder',
      error: 'Failed to save order',
      onSuccess: () => { setIsReordering(false); refresh(); },
    },
  );
  const saveOrder = reorder.run;

  // Search by caption or uploader; reordering always works on the full set.
  const searchLower = (searchQuery || '').trim().toLowerCase();
  const filteredItems = items
    .filter(item => isReordering || (VIEWS.find(v => v.id === view)?.match(item) && (!searchLower
      || [item.caption, item.uploaded_by].some(v => v && String(v).toLowerCase().includes(searchLower)))))
    .sort((a, b) => b.id - a.id);

  const picks = usePicks(filteredItems, (chosen, ids) => ({
    label: chosen.length === 1 ? 'One photo' : `${chosen.length} photos`,
    actions: isReordering ? [] : [
      { id: 'show', label: chosen.every((p) => p.hidden_reason === 'awaiting_approval') ? 'Approve' : 'Show', icon: Eye, variant: 'secondary', action: bulkShow, args: [ids], hidden: chosen.every((p) => p.is_visible) || chosen.some((p) => p.open_removal_requests) },
      { id: 'hide', label: 'Hide', icon: EyeOff, action: bulkHide, args: [ids], hidden: !chosen.some((p) => p.is_visible) },
      { id: 'position', label: 'Position', icon: Crop, hidden: chosen.length !== 1, onClick: () => setEditingItem(chosen[0]) },
      { id: 'delete', label: 'Delete', icon: Trash2, variant: 'danger', action: bulkDelete, args: [ids] },
    ],
  }));

  // The upload panel only takes space when it's needed: on request, for an
  // empty gallery, while uploading, or when files are dragged onto the page.
  const [uploaderOpen, setUploaderOpen] = useState(false);
  const showUploader = !isReordering && (uploaderOpen || items.length === 0 || uploadingFiles.length > 0);
  useEffect(() => {
    const onDragEnter = (e) => { if (e.dataTransfer?.types?.includes('Files')) setUploaderOpen(true); };
    window.addEventListener('dragenter', onDragEnter);
    return () => window.removeEventListener('dragenter', onDragEnter);
  }, []);

  const toolbarActions = [
    {
      id: 'upload',
      label: 'Upload Photos',
      icon: Upload,
      variant: 'secondary',
      onClick: () => setUploaderOpen(open => !open),
      hidden: isReordering,
    },
    {
      id: 'select-all',
      label: 'Select all',
      icon: ListChecks,
      onClick: () => picks.set(filteredItems.map((item) => item.id)),
      hidden: isReordering || settling || filteredItems.length === 0,
    },
    {
      id: 'reorder',
      label: isReordering ? 'Save Order' : 'Reorder',
      icon: ArrowUpDown,
      variant: isReordering ? 'secondary' : 'primary',
      hidden: items.length < 2,
      onClick: () => isReordering ? saveOrder() : setIsReordering(!isReordering),
    },
  ];

  return (
    <Page
        selection={settling ? takedowns.selection : picks.selection}
        actions={toolbarActions}
        hero={
          <AdminPageHero
            title="Photo Gallery"
            description={`${items.length} photos in gallery`}
            breadcrumb="Gallery"
          />
        }
        search="Search gallery…"
        filters={{ view: { options: ['grid', 'list'], value: viewMode, onChange: setViewMode } }}
        panel={{
          id: 'gallery',
          title: 'Photos',
          icon: ImageIcon,
          subtitle: isReordering ? 'Reordering shows every photo' : 'Drop photos anywhere on the page to upload',
          items: [
            ...VIEWS.map(({ match, ...v }) => ({ ...v, count: items.filter(match).length })),
            { id: 'takedown', label: 'Take-down requests', icon: Flag, count: takedowns.open.length },
          ],
          activeId: isReordering ? 'all' : view,
          onChange: (id) => { if (!isReordering) setView(id); },
        }}
      >
        {showUploader && (
          <div className="mb-5 rounded-xl border border-dashed border-tone-300 p-4">
            <div className="mb-3 flex items-center gap-3">
              <p className="flex-1 text-sm text-body"><span className="font-semibold text-ink">Add photos.</span> Drop them here, or anywhere on the page.</p>
              {items.length > 0 && uploadingFiles.length === 0 && (
                <button type="button" onClick={() => setUploaderOpen(false)} className="grid h-9 w-9 place-items-center rounded-full text-tone-500 hover:bg-contrast/5" aria-label="Close upload panel">
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <ImageUpload
              allowMultiple={true}
              maxFiles={10}
              showList={false}
              className="filepond-custom hide-filepond-list"
              onFileAdded={(file) => {
                setUploadingFiles(prev => [...prev, {
                  id: file.id,
                  name: file.filename,
                  progress: 0,
                  preview: URL.createObjectURL(file.file)
                }]);
              }}
              onFileProgress={(id, progress) => {
                setUploadingFiles(prev => prev.map(f =>
                  f.id === id ? { ...f, progress } : f
                ));
              }}
              onFileRemoved={(id) => {
                setUploadingFiles(prev => prev.filter(f => f.id !== id));
              }}
              onUpload={(url, id) => addUpload.run(url, id)}
            />
          </div>
        )}

        <AdminModal isOpen={!!editingItem} onClose={() => setEditingItem(null)} title="Photo position">
          {editingItem && (
            <form onSubmit={handleUpdate} className="space-y-4">
              <p className="text-sm text-tone-500">Which part of the photo stays in view where the website crops it.</p>
              <img src={getAssetUrl(editingItem.image_url)} alt="" className="h-48 w-full rounded-lg object-cover" style={{ objectPosition: editingItem.object_position || 'center' }} />
              <SegmentedControl
                sliding
                aria-label="Photo position"
                size="sm"
                fullWidth
               
                options={POSITION_OPTIONS}
                value={editingItem.object_position || 'center'}
                onChange={(pos) => setEditingItem({ ...editingItem, object_position: pos })}
              />
              <Button edit type="submit" variant="secondary" fullWidth loading={updatePhoto.pending}>Save</Button>
            </form>
          )}
        </AdminModal>

        {view === 'all' && !isReordering && takedowns.open.length > 0 && (
          <Notice icon={Flag} title={takedowns.open.length === 1 ? 'Someone asked for a photo to be taken down.' : `${takedowns.open.length} requests to take a photo down.`} action={<Button size="sm" onClick={() => setView('takedown')}>See {takedowns.open.length === 1 ? 'the Request' : 'the Requests'}</Button>}>
            {takedowns.open.length === 1 ? 'It’s hidden until you decide.' : 'The photos are hidden until you decide.'}
          </Notice>
        )}
        {view === 'all' && !isReordering && waiting > 0 && (
          <Notice icon={Baby} title={waiting === 1 ? 'A guest’s photo shows children.' : `${waiting} photos from guests show children.`} action={<Button size="sm" onClick={() => setView('approval')}>Look at {waiting === 1 ? 'It' : 'Them'}</Button>}>
            {waiting === 1 ? 'It goes on your website once you approve it.' : 'They go on your website once you approve them.'}
          </Notice>
        )}

        {settling ? takedowns.view : loading ? <EmptyState loading rows={4} /> : filteredItems.length === 0 && uploadingFiles.length === 0 ? (
          <EmptyState icon={ImageIcon} message="No photos here yet" searchQuery={searchQuery} />
        ) : isReordering ? (
          <Reorder.Group axis="y" values={items} onReorder={setItems} className={GRID}>
            {items.map((item) => (
              <Reorder.Item key={item.id} value={item} className="relative aspect-square cursor-grab overflow-hidden rounded-xl active:cursor-grabbing">
                <img src={getAssetUrl(item.image_url)} alt="" className="h-full w-full object-cover" />
                <span className="absolute bottom-2 right-2 grid h-8 w-8 place-items-center rounded-full bg-solid text-ink"><GripVertical className="h-4 w-4" aria-hidden="true" /></span>
              </Reorder.Item>
            ))}
          </Reorder.Group>
        ) : (
          <>
            {uploadingFiles.length > 0 && <Uploading files={uploadingFiles} />}
            {viewMode === 'grid' ? <PhotoGrid items={filteredItems} picks={picks} /> : (
              <PickList
                rows={filteredItems}
                picks={picks}
                describe={(item) => ({
                  title: item.caption || `Photo by ${item.uploaded_by || 'someone'}`,
                  leading: (
                    <>
                      <PickMark picked={picks.has(item.id)} className="mt-5" />
                      <img src={getAssetUrl(item.image_url)} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover" />
                    </>
                  ),
                  trailing: <Badge tone={item.is_visible ? 'ok' : 'neutral'}>{item.is_visible ? 'On the website' : hiddenLabel(item)}</Badge>,
                  children: item.is_guest_upload && <p className="text-sm text-tone-500">Sent by a guest</p>,
                })}
              />
            )}
          </>
        )}
    </Page>
  );
}

const GRID = 'grid grid-cols-2 gap-3 @2xl:grid-cols-3 @4xl:grid-cols-4';

/** The photos; picking one (or several) puts Show, Hide, Position and Delete on the bar. */
function PhotoGrid({ items, picks }) {
  return (
    <div className={GRID}>
      {items.map((item, i) => {
        const picked = picks.has(item.id);
        return (
          <button
            key={item.id}
            type="button"
            aria-pressed={picked}
            aria-label={`Photo ${i + 1}${item.uploaded_by ? `, by ${item.uploaded_by}` : ''}${item.is_visible ? '' : `, ${hiddenLabel(item).toLowerCase()}`}`}
            onClick={() => picks.toggle(item.id)}
            className={`relative aspect-square overflow-hidden rounded-xl bg-tone-200 transition-shadow ${picked ? 'ring-2 ring-accent ring-offset-2 ring-offset-solid' : ''}`}
          >
            <img src={getAssetUrl(item.image_url)} alt="" loading="lazy" className={`h-full w-full object-cover ${item.is_visible ? '' : 'opacity-50 grayscale'}`} />
            <PickMark picked={picked} className="absolute left-2.5 top-2.5" />
            {(!item.is_visible || item.is_guest_upload) && (
              <span className="absolute inset-x-2 bottom-2 flex flex-wrap gap-1 text-xs font-medium text-ink">
                {!item.is_visible && <span className="rounded-full bg-solid px-2.5 py-1">{hiddenLabel(item)}</span>}
                {item.is_guest_upload && <span className="max-w-full truncate rounded-full bg-solid px-2.5 py-1">From {item.uploaded_by || 'a guest'}</span>}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Photos on their way up, each with how far it has got. */
function Uploading({ files }) {
  return (
    <ul className="mb-5 space-y-2" aria-label="Uploading">
      {files.map((file) => (
        <li key={file.id} className="flex items-center gap-3">
          <img src={file.preview} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-ink">{file.name}</p>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-tone-200">
              <div className="h-full rounded-full bg-accent" style={{ width: `${file.progress * 100}%` }} />
            </div>
          </div>
          <span className="text-sm tabular-nums text-tone-500">{Math.round(file.progress * 100)}%</span>
        </li>
      ))}
    </ul>
  );
}
