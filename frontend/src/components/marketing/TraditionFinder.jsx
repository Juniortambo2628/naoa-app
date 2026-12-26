import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CalendarPlus, Search } from 'lucide-react';
import { Modal, labelCase } from '@okjt/ui';
import { Photo, PillLink } from '@okjt/site';
import { EssentialBadge } from './EssentialElements';
import UnconfirmedBadge from './UnconfirmedBadge';
import { traditionBySlug } from '../../config/traditions';
import { traditionPhotos } from '../../config/marketing';
import { isUnconfirmed } from '../../utils/traditionText';
import { plannableStages, searchTraditions } from '../../utils/traditionSearch';

/** Communities offered as one-tap answers under the question. */
const QUICK_PICKS = ['kikuyu', 'luo', 'luhya', 'kalenjin', 'kamba', 'kisii'];

const QUESTION = 'What tradition would you like to know about?';

/** Search by community or ceremony; choosing one previews it. */
function FinderSearch({ query, setQuery, onPick }) {
  const results = searchTraditions(query);
  const [active, setActive] = useState(0);
  const listId = useId();
  const current = Math.min(active, results.length - 1);
  const optionId = (i) => `${listId}-${i}`;

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && results[current]) {
      e.preventDefault();
      onPick(results[current].tradition.slug);
    }
  };

  return (
    <div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-accent" aria-hidden="true" />
        <input
          autoFocus
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-autocomplete="list"
          aria-label={QUESTION}
          aria-activedescendant={results.length ? optionId(current) : undefined}
          value={query}
          onChange={(e) => { setQuery(e.target.value); setActive(0); }}
          onKeyDown={onKeyDown}
          className="w-full rounded-full border border-line-strong bg-surface py-3.5 pl-12 pr-5 text-base text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
        />
      </div>
      <p className="sr-only" aria-live="polite">{results.length ? `${results.length} found` : 'Nothing found'}</p>
      <ul id={listId} role="listbox" aria-label="Communities" className="mt-4 max-h-[45vh] space-y-1 overflow-y-auto">
        {results.map(({ tradition, stage }, i) => (
          <li
            key={tradition.slug}
            id={optionId(i)}
            role="option"
            aria-selected={i === current}
            onClick={() => onPick(tradition.slug)}
            onMouseEnter={() => setActive(i)}
            className={`flex cursor-pointer items-baseline justify-between gap-3 rounded-2xl px-4 py-3 ${i === current ? 'bg-tint' : ''}`}
          >
            <span>
              <span className="font-semibold text-ink">{tradition.name}</span>
              <span className="ml-2 text-sm text-muted">{stage ? `${stage.name} — ${stage.meaning}` : tradition.people}</span>
            </span>
            <span className="shrink-0 text-xs text-accent">{tradition.region}</span>
          </li>
        ))}
      </ul>
      {results.length === 0 && (
        <p className="mt-4 text-sm text-soft">
          Not in the guide yet. <Link to="/traditions#community" className="font-semibold text-accent-strong underline">Tell us about your community</Link> — readers add the ones we’re missing.
        </p>
      )}
    </div>
  );
}

/** One community at a glance: its steps in order. The dialog's title names it; its buttons say where to go next. */
function FinderPreview({ tradition }) {
  const summaryRef = useRef(null);
  const plannable = plannableStages(tradition);
  const photo = traditionPhotos(tradition.slug)[0];

  // Screen readers start here when a community is chosen; not a control, so no focus ring.
  useEffect(() => summaryRef.current?.focus(), [tradition.slug]);

  return (
    <div>
      {photo && <div className="relative mb-6 h-36 overflow-hidden rounded-2xl sm:h-44"><Photo image={photo} width={900} alt="" /></div>}
      <div>
        <p ref={summaryRef} tabIndex={-1} style={{ outline: 'none' }} className="text-body">{tradition.summary}</p>
        <h3 className="mt-6 text-[11px] font-semibold !text-accent">The Steps, in Order</h3>
        <ol className="mt-3 space-y-3">
          {tradition.stages.map((stage, i) => (
            <li key={stage.key} className="flex gap-3">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-tint text-[11px] font-semibold text-soft">{i + 1}</span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-semibold text-ink">{stage.name}</span>
                  {stage.event && <CalendarPlus className="h-4 w-4 text-accent" aria-label="Naoa can plan this" />}
                  {stage.essential && <EssentialBadge />}
                  {isUnconfirmed(stage) && <UnconfirmedBadge compact />}
                </div>
                <div className="text-sm text-soft">{stage.meaning}</div>
              </div>
            </li>
          ))}
        </ol>
        {tradition.depth === 'brief' && (
          <p className="mt-4 text-xs text-muted">A shorter entry: we only include what reliable sources cover so far.</p>
        )}
        <div className="mt-6 rounded-2xl bg-tint p-4 text-sm text-body">
          <CalendarPlus className="mr-1.5 inline h-4 w-4 align-[-3px] text-accent" aria-hidden="true" />
          {plannable.length > 0
            ? <>Naoa turns <strong>{plannable.length === 1 ? 'this ceremony' : `these ${plannable.length} ceremonies`}</strong> into events — suggested dates, who usually comes, an invitation card for each — and you change anything.</>
            : <>These steps happen within other gatherings, so there is nothing separate to plan — the guide explains each one.</>}
        </div>
        <p className="mt-5 text-xs text-muted">Customs differ between clans and families — always confirm with your own elders.</p>
      </div>
    </div>
  );
}

/**
 * The hero's question — "What tradition would you like to know about?" —
 * with one-tap communities under it. Opens a dialog that searches the guide
 * and previews a community's steps, leading to its guide or its plan.
 */
export default function TraditionFinder() {
  const [open, setOpen] = useState(false);
  const [slug, setSlug] = useState(null);
  const [query, setQuery] = useState('');
  const opener = useRef(null);
  const tradition = slug ? traditionBySlug(slug) : null;

  const show = (pick, event) => {
    opener.current = event.currentTarget;
    setSlug(pick);
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    opener.current?.focus();
  };

  return (
    <div className="mx-auto mt-8 max-w-2xl">
      <button
        type="button"
        onClick={(e) => show(null, e)}
        className="group flex w-full items-center gap-3 rounded-full border border-white/40 bg-white/15 py-3 pl-5 pr-3 text-left text-white backdrop-blur-md transition-colors hover:bg-white/25"
      >
        <Search className="h-5 w-5 shrink-0 text-white/80" aria-hidden="true" />
        <span className="flex-1 text-base sm:text-lg">{QUESTION}</span>
        <span className="hidden rounded-full bg-white px-4 py-2 text-xs font-semibold text-ink sm:inline">Find It</span>
      </button>
      <div className="mt-4 flex flex-wrap justify-center gap-2" aria-label="Or start with">
        {QUICK_PICKS.map((pick) => {
          const t = traditionBySlug(pick);
          return t && (
            <button key={pick} type="button" onClick={(e) => show(pick, e)} className="rounded-full border border-white/30 px-3.5 py-1.5 text-xs font-semibold text-white/90 transition-colors hover:bg-white/15">
              {t.name}
            </button>
          );
        })}
      </div>
      <Modal
        open={open}
        onClose={close}
        sheet
        maxWidth="2xl"
        title={tradition ? `${tradition.name} marriage traditions` : QUESTION}
        description={tradition ? `${labelCase(tradition.people)} · ${labelCase(tradition.region)}` : 'Type a community or a ceremony — Luo, ruracio, ntheo…'}
        footer={tradition ? (
          <>
            <button type="button" onClick={() => setSlug(null)} className="mr-auto inline-flex items-center gap-1.5 py-2 text-sm font-semibold text-accent-strong hover:text-ink">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Another Community
            </button>
            <PillLink to={`/traditions/${tradition.slug}`} variant="outline" size="sm">Read the full guide</PillLink>
            {plannableStages(tradition).length > 0 && <PillLink to={`/plan/${tradition.slug}`} size="sm" arrow>Plan these ceremonies</PillLink>}
          </>
        ) : undefined}
      >
        <div className="text-left">
          {tradition
            ? <FinderPreview tradition={tradition} />
            : <FinderSearch query={query} setQuery={setQuery} onPick={setSlug} />}
        </div>
      </Modal>
    </div>
  );
}
