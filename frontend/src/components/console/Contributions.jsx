import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { Flag, Loader2, Search, ThumbsDown, ThumbsUp } from 'lucide-react';
import { consoleService } from '../../services/api';
import { traditionBySlug } from '../../config/traditions';

const FILTERS = [
  ['flagged', 'Reported'],
  ['all', 'All'],
  ['visible', 'Showing'],
  ['hidden', 'Hidden'],
  ['promoted', 'Reviewed'],
];

const STATUS_STYLE = {
  visible: 'bg-green-50 text-green-700',
  hidden: 'bg-amber-50 text-amber-700',
  promoted: 'bg-sky-50 text-sky-700',
};
const STATUS_LABEL = { visible: 'Showing', hidden: 'Hidden', promoted: 'Reviewed' };

const REASONS = {
  inaccurate: 'Not accurate',
  offensive: 'Offensive',
  sacred_or_private: 'Sacred or private',
  personal_information: 'Names or exposes someone',
  spam: 'Spam',
  other: 'Other',
};

/** Where a note belongs: "Luo · Ayie", "Luo (whole community)" or "New: Ilchamus". */
function placeOf(c) {
  if (c.community_name) return `New community: ${c.community_name}`;
  const t = traditionBySlug(c.tradition_slug);
  const stage = t?.stages.find((s) => s.key === c.stage_key);
  return `${t?.name ?? c.tradition_slug}${stage ? ` · ${stage.name}` : ' (whole community)'}`;
}

function Row({ c, onModerate, busy }) {
  const [note, setNote] = useState('');
  const act = (status) => onModerate(c.id, status, note).then(() => setNote(''));
  return (
    <li className="px-4 py-4">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className={`rounded-full px-2 py-0.5 font-medium ${STATUS_STYLE[c.status]}`}>{STATUS_LABEL[c.status] ?? c.status}</span>
        <span className="font-medium text-body">{placeOf(c)}</span>
        <span className="text-muted">· {new Date(c.created_at).toLocaleDateString(undefined, { dateStyle: 'medium' })}</span>
        <span className="inline-flex items-center gap-1 text-muted"><ThumbsUp className="h-3 w-3" aria-hidden="true" />{c.upvotes}</span>
        <span className="inline-flex items-center gap-1 text-muted"><ThumbsDown className="h-3 w-3" aria-hidden="true" />{c.downvotes}</span>
      </div>
      <p className="mt-2 whitespace-pre-line text-sm text-ink">{c.body}</p>
      {c.source_url && <a href={c.source_url} target="_blank" rel="noopener noreferrer nofollow" className="mt-1 inline-block text-xs text-accent-strong underline">{c.source_url}</a>}
      <div className="mt-2 text-xs text-muted">
        By {c.user ? `${c.user.name} (${c.user.email}) — shown as “${c.display_name}”` : 'a deleted account'}
      </div>
      {c.flags?.length > 0 && (
        <ul className="mt-2 space-y-1 rounded-xl bg-amber-50/60 p-3 text-xs text-amber-900">
          {c.flags.map((f) => (
            <li key={f.id} className="flex gap-2"><Flag className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />{REASONS[f.reason] ?? f.reason}{f.note ? ` — “${f.note}”` : ''}</li>
          ))}
        </ul>
      )}
      {c.moderation_note && <div className="mt-2 text-xs italic text-soft">Note: {c.moderation_note}</div>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input
          aria-label={`Moderation note for #${c.id}`}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Note for the log (optional)"
          className="min-w-[12rem] flex-1 rounded-full border border-line px-3 py-1 text-xs"
        />
        {c.status !== 'hidden' && <button type="button" disabled={busy} onClick={() => act('hidden')} className="rounded-full border border-line px-3 py-1 text-xs hover:bg-amber-50">Hide</button>}
        {c.status !== 'visible' && <button type="button" disabled={busy} onClick={() => act('visible')} className="rounded-full border border-line px-3 py-1 text-xs hover:bg-green-50">{c.status === 'hidden' ? 'Show again' : 'Unmark reviewed'}</button>}
        {c.status !== 'promoted' && <button type="button" disabled={busy} onClick={() => act('promoted')} className="rounded-full bg-ink px-3 py-1 text-xs text-white">Mark reviewed</button>}
      </div>
    </li>
  );
}

/**
 * Moderating community notes on the traditions guide: reported ones first,
 * everything including hidden notes, who wrote and reported them, and
 * hide / show again / mark reviewed — each recorded in the audit log.
 */
export default function Contributions() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState('flagged');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);

  const { data } = useQuery({
    queryKey: ['console', 'contributions', status, q, page],
    queryFn: () => consoleService.getContributions({ status, q: q || undefined, page }).then((r) => r.data),
    placeholderData: (p) => p,
  });

  const moderate = async (id, next, note) => {
    setBusy(true);
    try {
      await consoleService.moderateContribution(id, { status: next, note: note || null });
      toast.success({ hidden: 'Hidden', visible: 'Showing again', promoted: 'Marked reviewed' }[next]);
      await queryClient.invalidateQueries({ queryKey: ['console', 'contributions'] });
    } catch (err) {
      toast.error(err?.response?.data?.message || 'That didn’t work');
    }
    setBusy(false);
  };

  if (!data) return <div className="flex items-center gap-2 py-8 text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>;
  const results = data.contributions;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={status === id}
            onClick={() => { setStatus(id); setPage(1); }}
            className={`rounded-full px-3 py-1 text-xs ${status === id ? 'bg-ink text-white' : 'border border-line bg-white text-body'}`}
          >
            {label} ({data.counts[id] ?? 0})
          </button>
        ))}
        <label className="relative ml-auto">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input aria-label="Search notes" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search notes" className="rounded-full border border-line py-1.5 pl-8 pr-3 text-sm" />
        </label>
      </div>
      <ul className="mt-4 divide-y divide-tint rounded-2xl border border-line bg-white">
        {results.data.map((c) => <Row key={c.id} c={c} onModerate={moderate} busy={busy} />)}
        {results.data.length === 0 && <li className="px-4 py-6 text-center text-sm text-muted">Nothing here</li>}
      </ul>
      {results.last_page > 1 && (
        <div className="mt-3 flex items-center justify-end gap-3 text-sm">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-full border border-line px-3 py-1 disabled:opacity-40">Previous</button>
          <span className="text-muted">Page {results.current_page} of {results.last_page}</span>
          <button type="button" disabled={page >= results.last_page} onClick={() => setPage(page + 1)} className="rounded-full border border-line px-3 py-1 disabled:opacity-40">Next</button>
        </div>
      )}
    </div>
  );
}
