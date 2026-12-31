import { useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { Button, Modal, confirmAction } from '@okjt/ui';
import { Check, ImagePlus, Loader2, RotateCcw, Search, Trash2 } from 'lucide-react';
import { consoleService } from '../../services/api';
import { PHOTOS, photoUrl } from '../../config/marketing';
import { PLACEMENTS, PLACEMENT_PAGES } from '../../config/placements';
import { reloadSitePhotos } from '../../hooks/useSitePhotos';

const asList = (v) => (Array.isArray(v) ? v : [v]);
const BUILT_IN = Object.keys(PHOTOS);
const errorText = (err) => err.response?.data?.errors?.image?.[0] || err.response?.data?.message || 'That didn’t work.';

/** A small square of a picture, built in or uploaded. */
function Thumb({ photo: key, uploads, className = 'h-16 w-24' }) {
  const upload = uploads[key];
  const src = upload ? upload.small_url : photoUrl(key, 600);
  return <img src={src} alt={upload?.alt ?? PHOTOS[key] ?? ''} loading="lazy" className={`${className} shrink-0 rounded-lg bg-tint object-cover`} />;
}

/** Upload one or more pictures; resolves to the new uploads. */
async function uploadFiles(files) {
  const done = [];
  for (const file of files) {
    const form = new FormData();
    form.append('image', file);
    form.append('alt', file.name.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' '));
    try {
      done.push((await consoleService.uploadSiteMedia(form)).data);
    } catch (err) {
      toast.error(`${file.name}: ${errorText(err)}`);
    }
  }
  return done;
}

function UploadButton({ onUploaded, label = 'Upload pictures' }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const pick = async (files) => {
    if (!files.length) return;
    setBusy(true);
    const done = await uploadFiles([...files]);
    setBusy(false);
    if (done.length) { toast.success(`${done.length} uploaded`); onUploaded(done); }
  };
  return (
    <>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => { pick(e.target.files); e.target.value = ''; }} />
      <button type="button" disabled={busy} onClick={() => input.current.click()} className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />} {busy ? 'Uploading…' : label}
      </button>
    </>
  );
}

/** The gallery: choose the picture(s) for one place from uploads and the built-in photos. */
function Picker({ placement, current, uploads, uploadList, onClose, onSaved }) {
  const max = placement.count ?? (placement.multiple ? 8 : 1);
  const [chosen, setChosen] = useState(asList(current));
  const [source, setSource] = useState(uploadList.length ? 'uploads' : 'built-in');
  const [search, setSearch] = useState('');
  const [extra, setExtra] = useState([]);
  const [saving, setSaving] = useState(false);
  const allUploads = [...extra, ...uploadList.filter((u) => !extra.some((e) => e.ref === u.ref))];
  const lookup = { ...uploads, ...Object.fromEntries(extra.map((u) => [u.ref, u])) };

  const q = search.trim().toLowerCase();
  const items = source === 'uploads'
    ? allUploads.filter((u) => !q || u.alt.toLowerCase().includes(q)).map((u) => u.ref)
    : BUILT_IN.filter((key) => !q || key.toLowerCase().includes(q) || (PHOTOS[key] || '').toLowerCase().includes(q));

  const toggle = (key) => {
    if (max === 1) { setChosen([key]); return; }
    setChosen((list) => (list.includes(key) ? list.filter((k) => k !== key) : list.length >= max ? list : [...list, key]));
  };
  const save = async () => {
    setSaving(true);
    try {
      await consoleService.setSitePlacement(placement.key, chosen);
      toast.success('Saved — recorded in the audit log');
      onSaved();
    } catch (err) {
      toast.error(errorText(err));
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      sheet
      maxWidth="5xl"
      title={placement.label}
      description={`${placement.page} · crops best: ${placement.shape} · ${max === 1 ? 'pick one' : placement.count ? `pick up to ${max}, shown side by side` : `pick up to ${max}; they cross-fade in the order you pick`}`}
      footer={(
        <>
          <div className="flex min-w-0 flex-1 gap-2 overflow-x-auto">
            {chosen.map((key, i) => (
              <span key={key} className="relative">
                <Thumb photo={key} uploads={lookup} className="h-12 w-16" />
                {max > 1 && <span className="absolute -left-1 -top-1 grid h-5 w-5 place-items-center rounded-full bg-ink text-[10px] text-white">{i + 1}</span>}
              </span>
            ))}
            {chosen.length === 0 && <span className="text-sm text-muted">Pick a picture above</span>}
          </div>
          {max > 1 && chosen.length > 0 && <Button onClick={() => setChosen([])}>Clear</Button>}
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="secondary" loading={saving} disabled={!chosen.length} onClick={save}>Use These</Button>
        </>
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        {[['uploads', `Your uploads (${allUploads.length})`], ['built-in', `Built-in photos (${BUILT_IN.length})`]].map(([id, label]) => (
          <button key={id} type="button" aria-pressed={source === id} onClick={() => setSource(id)}
            className={`rounded-full px-3 py-1.5 text-sm ${source === id ? 'bg-ink text-white' : 'border border-line bg-white text-soft'}`}>{label}</button>
        ))}
        <label className="relative ml-auto">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search pictures" aria-label="Search pictures"
            className="w-56 rounded-full border border-line bg-white py-1.5 pl-9 pr-3 text-sm" />
        </label>
        <UploadButton label="Upload" onUploaded={(done) => { setExtra((e) => [...done, ...e]); setSource('uploads'); if (max === 1) setChosen([done[0].ref]); }} />
      </div>

      <div className="mt-5">
        {items.length === 0 ? (
          <div className="grid h-40 place-items-center rounded-2xl border border-dashed border-line-strong text-sm text-muted">
            {source === 'uploads' ? 'No uploads yet — upload a picture to use it here.' : 'Nothing matches.'}
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {items.map((key) => {
              const at = chosen.indexOf(key);
              return (
                <li key={key}>
                  <button type="button" aria-pressed={at >= 0} onClick={() => toggle(key)}
                    className={`group relative block w-full overflow-hidden rounded-xl text-left ring-2 ${at >= 0 ? 'ring-accent' : 'ring-transparent hover:ring-line-strong'}`}>
                    <Thumb photo={key} uploads={lookup} className="aspect-[4/3] h-auto w-full" />
                    {at >= 0 && <span className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-accent text-xs font-semibold text-white">{max === 1 ? <Check className="h-4 w-4" /> : at + 1}</span>}
                    <span className="block truncate px-1 pt-1 text-xs text-soft">{lookup[key]?.alt || PHOTOS[key] || key}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Modal>
  );
}

/** An upload in the library: its description, where it's used, and delete. */
function UploadCard({ upload, onChanged }) {
  const [alt, setAlt] = useState(upload.alt);
  const saveAlt = async () => {
    if (alt.trim() === upload.alt) return;
    try { await consoleService.updateSiteMedia(upload.ref.slice(7), { alt }); onChanged(); } catch (err) { toast.error(errorText(err)); }
  };
  const remove = async () => {
    if (!await confirmAction({ title: 'Delete this picture?', message: 'This can’t be undone.', confirmLabel: 'Delete', tone: 'danger' })) return;
    try { await consoleService.deleteSiteMedia(upload.ref.slice(7)); toast.success('Deleted'); onChanged(); } catch (err) { toast.error(errorText(err)); }
  };
  return (
    <li className="overflow-hidden rounded-2xl border border-line bg-white">
      <img src={upload.small_url} alt={upload.alt} loading="lazy" className="aspect-[4/3] w-full object-cover" />
      <div className="space-y-2 p-3">
        <input value={alt} onChange={(e) => setAlt(e.target.value)} onBlur={saveAlt} placeholder="Describe the picture" aria-label="Description"
          className="w-full rounded-lg border border-line px-2 py-1 text-sm" />
        <div className="flex items-center justify-between gap-2 text-xs text-muted">
          <span>{upload.width}×{upload.height} · {upload.used_in.length ? `Used in ${upload.used_in.length}` : 'Not used'}</span>
          <button type="button" onClick={remove} disabled={upload.used_in.length > 0} title={upload.used_in.length ? 'Swap it out of every place first' : 'Delete'}
            className="rounded-full p-1.5 text-red-600 hover:bg-red-50 disabled:text-line-strong disabled:hover:bg-transparent" aria-label="Delete picture"><Trash2 className="h-4 w-4" /></button>
        </div>
      </div>
    </li>
  );
}

/**
 * The console's Site images: every place on Naoa's public pages that shows a
 * photo, what it shows now, and a gallery to change it from — the built-in
 * photos or pictures staff upload. Every change goes in the audit log.
 */
export default function SiteImages() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState('All');
  const [editing, setEditing] = useState(null);
  const [dragging, setDragging] = useState(false);
  const { data, isLoading } = useQuery({ queryKey: ['console', 'site-media'], queryFn: () => consoleService.getSiteMedia().then((r) => r.data) });
  const uploadList = useMemo(() => data?.media ?? [], [data]);
  const uploads = useMemo(() => Object.fromEntries(uploadList.map((u) => [u.ref, u])), [uploadList]);
  const placements = data?.placements ?? {};

  const refresh = () => { queryClient.invalidateQueries({ queryKey: ['console'] }); reloadSitePhotos(); };
  const reset = async (p) => {
    try { await consoleService.resetSitePlacement(p.key); toast.success('Back to the default'); refresh(); } catch (err) { toast.error(errorText(err)); }
  };
  const drop = async (e) => {
    e.preventDefault(); setDragging(false);
    const done = await uploadFiles([...e.dataTransfer.files].filter((f) => f.type.startsWith('image/')));
    if (done.length) { toast.success(`${done.length} uploaded`); refresh(); }
  };

  if (isLoading) return <div className="grid h-40 place-items-center"><Loader2 className="h-5 w-5 animate-spin text-muted" /></div>;
  const shown = PLACEMENTS.filter((p) => page === 'All' || p.page === page);

  return (
    <div className="space-y-10">
      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-lg font-semibold">Places on the site</div>
            <div className="text-sm text-muted">Every photo on Naoa’s public pages. Change one, and the site shows it within a minute.</div>
          </div>
        </div>
        <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
          {['All', ...PLACEMENT_PAGES].map((p) => (
            <button key={p} type="button" aria-pressed={page === p} onClick={() => setPage(p)}
              className={`whitespace-nowrap rounded-full px-3 py-1.5 text-sm ${page === p ? 'bg-ink text-white' : 'border border-line bg-white text-soft'}`}>{p}</button>
          ))}
        </div>
        <ul className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {shown.map((p) => {
            const changed = Boolean(placements[p.key]?.length);
            const current = changed ? placements[p.key] : asList(p.default);
            return (
              <li key={p.key} className="flex gap-4 rounded-2xl border border-line bg-white p-3">
                <div className="flex shrink-0 -space-x-6">
                  {current.slice(0, 3).map((key) => <Thumb key={key} photo={key} uploads={uploads} className="h-16 w-24 ring-2 ring-white" />)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-muted">{p.page}{current.length > 1 ? ` · ${current.length} pictures` : ''}</div>
                  <div className="truncate text-sm font-medium" title={p.label}>{p.label}</div>
                  <div className="mt-2 flex items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[11px] ${changed ? 'bg-amber-50 text-amber-800' : 'bg-tone-100 text-tone-600'}`}>{changed ? 'Changed' : 'Default'}</span>
                    <button type="button" onClick={() => setEditing(p)} className="rounded-full border border-line px-3 py-1 text-xs font-medium hover:bg-tint">Change</button>
                    {changed && <button type="button" onClick={() => reset(p)} className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs text-muted hover:bg-tint"><RotateCcw className="h-3 w-3" /> Reset</button>}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section onDragOver={(e) => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={drop}
        className={`rounded-3xl border-2 border-dashed p-5 transition-colors ${dragging ? 'border-accent bg-tint' : 'border-transparent'}`}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-lg font-semibold">Your uploads</div>
            <div className="text-sm text-muted">JPEG, PNG or WebP up to 15 MB — or drop files here. Each is saved at 2000 px and 900 px.</div>
          </div>
          <UploadButton onUploaded={refresh} />
        </div>
        {uploadList.length === 0
          ? <div className="mt-4 grid h-32 place-items-center rounded-2xl border border-dashed border-line-strong text-sm text-muted">No uploads yet</div>
          : <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{uploadList.map((u) => <UploadCard key={u.ref} upload={u} onChanged={refresh} />)}</ul>}
      </section>

      {editing && (
        <Picker placement={editing} current={placements[editing.key]?.length ? placements[editing.key] : editing.default}
          uploads={uploads} uploadList={uploadList} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />
      )}
    </div>
  );
}
