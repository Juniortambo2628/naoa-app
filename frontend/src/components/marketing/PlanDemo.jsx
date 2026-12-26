import { useState } from 'react';
import { Check, Mail, MapPin, Users } from 'lucide-react';
import { PillLink } from '@okjt/site';
import { EssentialBadge } from './EssentialElements';
import { TRADITIONS, traditionBySlug } from '../../config/traditions';
import { HOSTED_AT_LABELS, INVITEE_LABELS, suggestDates } from '../../utils/planning';
import { formatEventDate } from '../../utils/events';
import { plannableStages } from '../../utils/traditionSearch';

/** Communities with ceremonies to plan, in the guide's order. */
const PLANNABLE = TRADITIONS.filter((t) => plannableStages(t).length > 0);

function StepTitle({ n, children }) {
  return (
    <h3 className="flex items-center gap-3 !font-sans text-sm !font-semibold !text-ink">
      <span className="grid h-7 w-7 place-items-center rounded-full bg-ink text-xs text-white">{n}</span>
      {children}
    </h3>
  );
}

/**
 * "From tradition to plan", tried on the front page: pick a community, tick
 * its ceremonies, and see the events Naoa would set up — the same
 * suggestions the planning wizard makes once you have a wedding.
 */
export default function PlanDemo({ initial = 'luo' }) {
  const [slug, setSlug] = useState(initial);
  const [skipped, setSkipped] = useState({});
  const [weddingDate, setWeddingDate] = useState('');
  const tradition = traditionBySlug(slug);
  const stages = plannableStages(tradition);
  const chosen = stages.filter((s) => !skipped[s.key]);
  const dates = suggestDates(chosen.length, weddingDate || null);

  const choose = (next) => {
    setSlug(next);
    setSkipped({});
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <div className="rounded-3xl bg-white p-6 sm:p-8 lg:col-span-3">
        <StepTitle n={1}>Your Community</StepTitle>
        <div role="radiogroup" aria-label="Community" className="mt-5 flex flex-wrap gap-2 lg:flex-col lg:flex-nowrap">
          {PLANNABLE.slice(0, 8).map((t) => (
            <button
              key={t.slug}
              type="button"
              role="radio"
              aria-checked={t.slug === slug}
              onClick={() => choose(t.slug)}
              className={`rounded-full px-4 py-2 text-left text-sm font-semibold transition-colors ${t.slug === slug ? 'bg-ink text-white' : 'bg-tint text-body hover:bg-line'}`}
            >
              {t.name}
            </button>
          ))}
        </div>
        <select
          value={slug}
          onChange={(e) => choose(e.target.value)}
          aria-label="All communities"
          className="mt-5 w-full rounded-full border border-line-strong bg-white px-4 py-2 text-sm text-ink"
        >
          {PLANNABLE.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}
        </select>
      </div>

      <div className="rounded-3xl bg-white p-6 sm:p-8 lg:col-span-4">
        <StepTitle n={2}>The Ceremonies You’ll Hold</StepTitle>
        <p className="mt-3 text-sm text-soft">{tradition.summary}</p>
        <ul className="mt-5 space-y-2">
          {stages.map((stage) => {
            const on = !skipped[stage.key];
            return (
              <li key={stage.key}>
                <label className={`flex cursor-pointer gap-3 rounded-2xl border p-3 transition-colors ${on ? 'border-accent-soft bg-paper-warm' : 'border-line'}`}>
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => setSkipped((s) => ({ ...s, [stage.key]: on }))}
                    className="mt-1 h-4 w-4 accent-ink"
                  />
                  <span>
                    <span className="block font-semibold text-ink">{stage.name}</span>
                    <span className="block text-sm text-soft">{stage.meaning}</span>
                    {stage.essential && <EssentialBadge className="mt-1.5" />}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="rounded-3xl bg-ink p-6 text-white sm:p-8 lg:col-span-5">
        <h3 className="flex items-center gap-3 !font-sans text-sm !font-semibold !text-white">
          <span className="grid h-7 w-7 place-items-center rounded-full bg-white text-xs text-ink">3</span>
          Your Plan, Ready to Change
        </h3>
        <label className="mt-4 flex flex-wrap items-center gap-2 text-sm text-white/75">
          Wedding day (optional)
          <input
            type="date"
            value={weddingDate}
            onChange={(e) => setWeddingDate(e.target.value)}
            className="rounded-full border border-white/30 bg-white/10 px-3 py-1 text-sm text-white [color-scheme:dark]"
          />
        </label>
        <ol aria-live="polite" className="mt-5 space-y-3">
          {chosen.map((stage, i) => (
            <li key={stage.key} className="rounded-2xl bg-white/10 p-4">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-semibold">{stage.name}</span>
                <span className="shrink-0 text-xs text-line">{formatEventDate(dates[i])}</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-white/75">
                <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" aria-hidden="true" />{INVITEE_LABELS[stage.event.invitees]}</span>
                {stage.event.hostedAt && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" aria-hidden="true" />{HOSTED_AT_LABELS[stage.event.hostedAt]}</span>}
                <span className="inline-flex items-center gap-1"><Mail className="h-3.5 w-3.5" aria-hidden="true" />Invitation card drafted</span>
              </div>
            </li>
          ))}
          {chosen.length === 0 && <li className="text-sm text-white/70">Tick at least one ceremony.</li>}
        </ol>
        <ul className="mt-5 space-y-1.5 text-sm text-white/80">
          {['Each ceremony gets its own guest list and replies', 'Dates spaced three weeks apart, ahead of your wedding', 'Invitations worded for the occasion — edit them freely'].map((line) => (
            <li key={line} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-line" aria-hidden="true" />{line}</li>
          ))}
        </ul>
        <PillLink to={`/plan/${slug}`} variant="light" className="mt-6 w-full sm:w-auto" arrow>
          Plan {tradition.name} ceremonies
        </PillLink>
      </div>
    </div>
  );
}
