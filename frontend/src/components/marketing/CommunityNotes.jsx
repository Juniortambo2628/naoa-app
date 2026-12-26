import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import { ThumbsUp, ThumbsDown, Flag, Trash2, MessageSquarePlus, BadgeCheck, ExternalLink, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { contributionService } from '../../services/api';
import { useContributions, useSignInPath } from '../../hooks/useContributions';
import { Eyebrow } from '@okjt/site';

const KINDS = {
  addition: 'Something to add',
  correction: 'A correction',
  new_stage: 'A step the guide is missing',
};

const KIND_BADGES = { addition: 'Adds to this', correction: 'Correction', new_stage: 'Missing step', new_community: 'New community' };

const FLAG_REASONS = {
  inaccurate: 'It isn’t accurate',
  offensive: 'It’s offensive or disrespectful',
  sacred_or_private: 'It shares something sacred or private',
  personal_information: 'It names or exposes someone',
  spam: 'It’s spam or advertising',
  other: 'Something else',
};

const errorMessage = (err, fallback) => {
  const errors = err?.response?.data?.errors;
  return (errors && Object.values(errors)[0]?.[0]) || err?.response?.data?.message || fallback;
};

/**
 * One contribution as readers see it: the note, who added it (first name),
 * when, and how many readers agree — with voting, reporting and, for its
 * author, removing.
 */
export function NoteCard({ note, stageName, onChanged }) {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const signIn = useSignInPath();
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState('inaccurate');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  const act = async (fn, done) => {
    if (!isAuthenticated) {
      navigate(signIn);
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await fn();
      if (done) setMessage(done);
      onChanged();
    } catch (err) {
      setMessage(errorMessage(err, 'That didn’t work. Please try again.'));
    }
    setBusy(false);
  };

  const vote = (value) => act(() => contributionService.vote(note.id, note.my_vote === value ? 0 : value));

  return (
    <li className="rounded-2xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full bg-tint px-2.5 py-0.5 font-medium text-soft">{KIND_BADGES[note.kind]}</span>
        {stageName && <span className="text-muted">on {stageName}</span>}
        {note.reviewed && (
          <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2.5 py-0.5 font-medium text-green-700">
            <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" /> Reviewed by Naoa
          </span>
        )}
      </div>
      <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink">{note.body}</p>
      {note.source_url && (
        <a href={note.source_url} target="_blank" rel="noopener noreferrer nofollow ugc" className="mt-2 inline-flex items-center gap-1 text-xs text-accent-strong underline">
          Source <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-muted">
          {note.contributor ? `${note.contributor} · contributor` : 'A former contributor'} · {formatDistanceToNow(new Date(note.created_at), { addSuffix: true })}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => vote(1)}
            disabled={busy || note.mine}
            aria-pressed={note.my_vote === 1}
            aria-label={`Agree (${note.upvotes})`}
            title={note.mine ? 'You can’t vote on your own note' : 'I agree'}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs ${note.my_vote === 1 ? 'bg-fill text-on-ink' : 'bg-tint text-body hover:bg-tint'} disabled:opacity-60`}
          >
            <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" /> {note.upvotes}
          </button>
          <button
            type="button"
            onClick={() => vote(-1)}
            disabled={busy || note.mine}
            aria-pressed={note.my_vote === -1}
            aria-label={`Disagree (${note.downvotes})`}
            title={note.mine ? 'You can’t vote on your own note' : 'I don’t agree'}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs ${note.my_vote === -1 ? 'bg-fill text-on-ink' : 'bg-tint text-body hover:bg-tint'} disabled:opacity-60`}
          >
            <ThumbsDown className="h-3.5 w-3.5" aria-hidden="true" /> {note.downvotes}
          </button>
          {note.mine ? (
            <button type="button" onClick={() => act(() => contributionService.remove(note.id))} disabled={busy} className="ml-1 inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs text-muted hover:text-red-700">
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Remove
            </button>
          ) : (
            <button
              type="button"
              onClick={() => (isAuthenticated ? setReporting(!reporting) : navigate(signIn))}
              disabled={note.flagged_by_me}
              className="ml-1 inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs text-muted hover:text-ink disabled:opacity-60"
            >
              <Flag className="h-3.5 w-3.5" aria-hidden="true" /> {note.flagged_by_me ? 'Reported' : 'Report'}
            </button>
          )}
        </div>
      </div>
      {reporting && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-paper p-3">
          <label className="text-xs text-body" htmlFor={`flag-${note.id}`}>Why?</label>
          <select id={`flag-${note.id}`} value={reason} onChange={(e) => setReason(e.target.value)} className="rounded-lg border border-line bg-surface px-2 py-1 text-xs">
            {Object.entries(FLAG_REASONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <button
            type="button"
            disabled={busy}
            onClick={() => act(() => contributionService.flag(note.id, reason), 'Thank you — a moderator will take a look.').then(() => setReporting(false))}
            className="rounded-full bg-fill px-3 py-1 text-xs text-on-ink"
          >
            Send report
          </button>
        </div>
      )}
      {message && <p role="status" className="mt-2 text-xs text-soft">{message}</p>}
    </li>
  );
}

/**
 * Add a note: to a community the guide covers (`tradition`), optionally on
 * one of its steps, or about a community it doesn't cover (`newCommunity`).
 */
export function NoteForm({ tradition, newCommunity = false, defaultStage = '', onAdded }) {
  const [form, setForm] = useState({ kind: 'addition', stage_key: defaultStage, community_name: '', body: '', source_url: '', accept_guidelines: false });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await contributionService.create(newCommunity
        ? { community_name: form.community_name, kind: 'new_community', body: form.body, source_url: form.source_url || null, accept_guidelines: form.accept_guidelines }
        : { tradition_slug: tradition.slug, stage_key: form.stage_key || null, kind: form.kind, body: form.body, source_url: form.source_url || null, accept_guidelines: form.accept_guidelines });
      setForm((f) => ({ ...f, body: '', source_url: '', community_name: '' }));
      onAdded();
    } catch (err) {
      setError(errorMessage(err, 'Your note couldn’t be added. Please try again.'));
    }
    setSaving(false);
  };

  const field = 'mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent-soft';

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-line bg-paper p-5">
      {newCommunity ? (
        <label className="block text-sm text-body">
          Community
          <input className={field} value={form.community_name} onChange={set('community_name')} placeholder="e.g. Ilchamus, Sabaot, Bajuni" required />
        </label>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block text-sm text-body">
            What is it?
            <select className={field} value={form.kind} onChange={set('kind')}>
              {Object.entries(KINDS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="block text-sm text-body">
            About
            <select className={field} value={form.stage_key} onChange={set('stage_key')}>
              <option value="">The {tradition.name} traditions in general</option>
              {tradition.stages.map((stage) => <option key={stage.key} value={stage.key}>{stage.name} — {stage.meaning}</option>)}
            </select>
          </label>
        </div>
      )}
      <label className="block text-sm text-body">
        {newCommunity ? 'What happens at a marriage in this community?' : 'Your note'}
        <textarea
          className={field}
          rows={4}
          minLength={20}
          maxLength={2000}
          required
          value={form.body}
          onChange={set('body')}
          placeholder="Say where it applies — customs differ by clan and family. Please don’t share anything meant to stay within the family or the elders."
        />
      </label>
      <label className="block text-sm text-body">
        Source (optional)
        <input className={field} type="url" value={form.source_url} onChange={set('source_url')} placeholder="A book, article or recording that backs this up" />
      </label>
      <label className="flex items-start gap-2 text-sm text-body">
        <input type="checkbox" className="mt-1" checked={form.accept_guidelines} onChange={set('accept_guidelines')} required />
        <span>
          I’ve read the <Link to="/community-guidelines" className="text-accent-strong underline">community guidelines</Link>. My first name will show with my note.
        </span>
      </label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button type="submit" disabled={saving} className="rounded-full bg-fill px-5 py-2 text-sm font-semibold text-on-ink disabled:opacity-60">
        {saving ? 'Adding…' : 'Add my note'}
      </button>
    </form>
  );
}

/**
 * "From the community" on a tradition page: what people have added, best
 * supported first, filterable by step — always apart from Naoa's own text.
 */
export default function CommunityNotes({ tradition, stage, onStageChange }) {
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const signIn = useSignInPath();
  const { data, isLoading } = useContributions(tradition.slug);
  const [adding, setAdding] = useState(false);

  const notes = data?.contributions ?? [];
  const byStage = data?.by_stage ?? {};
  const stageName = Object.fromEntries(tradition.stages.map((s) => [s.key, s.name]));
  const shown = stage === 'general' ? notes.filter((n) => !n.stage_key) : stage ? notes.filter((n) => n.stage_key === stage) : notes;
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['contributions', tradition.slug] });

  const pill = (value, label, count) => (
    <button
      type="button"
      key={value || 'all'}
      onClick={() => onStageChange(value)}
      aria-pressed={stage === value}
      className={`rounded-full px-3 py-1 text-xs ${stage === value ? 'bg-fill text-on-ink' : 'bg-surface text-body hover:bg-tint'}`}
    >
      {label}{count !== undefined ? ` (${count})` : ''}
    </button>
  );

  return (
    <section aria-labelledby="community-title">
      <Eyebrow>From the community</Eyebrow>
      <h2 id="community-title" className="mt-2 !font-display text-3xl !font-light tracking-tight !text-ink">What families add</h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-soft">
        Notes from people who know these customs. They are not checked by Naoa and don’t change the guide above — the votes show how many readers agree.
        {' '}<Link to="/community-guidelines" className="text-accent-strong underline">Community guidelines</Link>
      </p>

      <div className="mt-5 flex flex-wrap gap-2">
        {pill(null, 'All', notes.length)}
        {pill('general', 'Whole community', notes.filter((n) => !n.stage_key).length)}
        {tradition.stages.filter((s) => byStage[s.key]).map((s) => pill(s.key, s.name, byStage[s.key]))}
      </div>

      <div className="mt-5">
        {isAuthenticated ? (
          adding ? (
            <NoteForm tradition={tradition} defaultStage={stage && stage !== 'general' ? stage : ''} onAdded={() => { setAdding(false); refresh(); }} />
          ) : (
            <button type="button" onClick={() => setAdding(true)} className="inline-flex items-center gap-2 rounded-full bg-fill px-5 py-2 text-sm font-semibold text-on-ink">
              <MessageSquarePlus className="h-4 w-4" aria-hidden="true" /> Add what you know
            </button>
          )
        ) : (
          <Link to={signIn} className="inline-flex items-center gap-2 rounded-full bg-fill px-5 py-2 text-sm font-semibold text-on-ink">
            <MessageSquarePlus className="h-4 w-4" aria-hidden="true" /> Sign in to add what you know or vote
          </Link>
        )}
      </div>

      {isLoading ? (
        <p className="mt-5 text-sm text-muted">Loading notes…</p>
      ) : shown.length === 0 ? (
        <div className="mt-5 flex items-center gap-3 rounded-2xl border border-dashed border-line-strong p-5 text-sm text-soft">
          <Users className="h-5 w-5 text-accent-soft" aria-hidden="true" />
          No notes here yet. If you know these customs, yours could be the first.
        </div>
      ) : (
        <ul className="mt-5 space-y-3">
          {shown.map((note) => <NoteCard key={note.id} note={note} stageName={stageName[note.stage_key]} onChanged={refresh} />)}
        </ul>
      )}
    </section>
  );
}
