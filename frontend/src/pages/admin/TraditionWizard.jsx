import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Check, Users, Palette, CalendarDays, ClipboardList, ListChecks, Map } from 'lucide-react';
import { TRADITIONS, traditionBySlug } from '../../config/traditions';
import { languageByCode } from '../../config/languages';
import { useSchedule, useSettings, useContent } from '../../hooks/useApiHooks';
import useSiteLanguages from '../../hooks/useSiteLanguages';
import useRole from '../../hooks/useRole';
import { Badge, Button } from '@okjt/ui';
import { useAdminAction, AdminPageHero, AdminInput, AdminSelect, AdminTextarea } from '@okjt/dashboard';
import { planService, translateService } from '../../services/api';
import { getWeddingInfo } from '../../utils/weddingInfo';
import { WEDDING_DEFAULTS } from '../../utils/weddingDefaults';
import { weddingSlug } from '../../utils/wedding';
import { useAuth } from '../../context/AuthContext';
import { pendingPlan, clearPlan, suggestDates, INVITEE_LABELS, HOSTED_AT_LABELS } from '../../utils/planning';
import { buildEventInvitation, templateContent, wordingSource } from '../../utils/invitationTemplates';
import { formatEventDate } from '../../utils/events';
import Page, { Block } from '../../components/admin/Page';
import { EssentialBadge } from '../../components/marketing/EssentialElements';
import UnconfirmedBadge from '../../components/marketing/UnconfirmedBadge';
import { lineText, isUnconfirmed } from '../../utils/traditionText';

const STEPS = [
  { id: 'community', label: 'Community', icon: Map, description: 'Whose traditions' },
  { id: 'ceremonies', label: 'Ceremonies', icon: ListChecks, description: 'Which ones you’ll hold' },
  { id: 'details', label: 'Details', icon: CalendarDays, description: 'When and where' },
  { id: 'review', label: 'Review', icon: ClipboardList, description: 'Check it, then plan it' },
];

const SOURCE_LABELS = {
  written: 'written by Naoa',
  translated: 'machine-translated — check it',
  fallback: 'in Kiswahili for you to translate',
};

/**
 * Plan it with Naoa: pick a community, choose which of its ceremonies you'll
 * hold, set their details, and get an event for each — with a draft
 * invitation in the wedding's languages and the to-dos to go with it.
 */
export default function TraditionWizard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { canEdit } = useRole();
  const navigate = useNavigate();
  const { data: events = [] } = useSchedule();
  const { data: settings } = useSettings();
  const { data: content } = useContent();
  const siteLanguages = useSiteLanguages();

  const initial = traditionBySlug(searchParams.get('tradition') || pendingPlan() || '');
  const [slug, setSlug] = useState(initial?.slug ?? '');
  const [step, setStep] = useState(initial ? 1 : 0);
  const [selected, setSelected] = useState(null); // { [stageKey]: true }
  const [details, setDetails] = useState({});
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  // The community a tradition page's "Start planning" chose is now in the URL.
  useEffect(() => clearPlan(), []);

  const tradition = traditionBySlug(slug);
  const plannable = useMemo(() => (tradition?.stages ?? []).filter((s) => s.event), [tradition]);
  const planned = useMemo(() => Object.fromEntries(events.filter((e) => e.stage_key).map((e) => [e.stage_key, e])), [events]);
  // Until the couple chooses, every ceremony not planned yet is ticked.
  const chosen = selected ?? Object.fromEntries(plannable.filter((s) => !planned[s.key]).map((s) => [s.key, true]));
  const chosenStages = plannable.filter((s) => chosen[s.key]);
  // Steps the courts treat as what makes the marriage valid, not in the plan.
  const essentialMissing = (tradition?.stages ?? []).filter((s) => s.essential && !chosen[s.key] && !planned[s.key]);
  const info = getWeddingInfo(settings, content);
  // The names on the cards: never the placeholder — the wedding's own name instead.
  const { weddings = [] } = useAuth();
  const coupleNames = info.couple_names !== WEDDING_DEFAULTS.coupleNames
    ? info.couple_names
    : weddings.find((w) => w.slug === weddingSlug())?.name || info.couple_names;
  const languageCodes = siteLanguages.map((l) => l.code);

  const pickCommunity = (next) => {
    setSlug(next);
    setSelected(null);
    setDetails({});
    const params = new URLSearchParams(searchParams);
    params.set('tradition', next);
    setSearchParams(params, { replace: true });
  };

  // Details start from the tradition's suggestions, or from the event when it's already planned.
  const toDetails = () => {
    const dates = suggestDates(chosenStages.length, settings?.wedding_date);
    setDetails((current) => Object.fromEntries(chosenStages.map((stage, i) => {
      const existing = planned[stage.key];
      return [stage.key, current[stage.key] ?? {
        event_date: existing?.event_date?.slice(0, 10) ?? dates[i],
        event_time: existing?.event_time?.slice(0, 5) ?? '',
        hosted_at: existing?.hosted_at ?? stage.event.hostedAt ?? '',
        venue: existing?.venue ?? '',
        dress_code: existing?.dress_code ?? stage.event.dressCode ?? '',
        bring: (existing?.bring ?? stage.event.bring ?? []).join('\n'),
        invite_everyone: !existing && stage.event.invitees === 'all',
      }];
    })));
    setStep(2);
  };

  const setDetail = (key, field, value) => setDetails((d) => ({ ...d, [key]: { ...d[key], [field]: value } }));

  // Builds each ceremony's starter invitation (translating it), then plans them all.
  const plan = useAdminAction(async () => {
    setError(null);
    const stages = await Promise.all(chosenStages.map(async (stage) => {
      const d = details[stage.key];
      const words = await templateContent({
        eventName: stage.name,
        meaning: stage.meaning,
        coupleNames,
        languages: languageCodes,
        translate: translateService.translate,
      });
      return {
        key: stage.key,
        event_date: d.event_date,
        event_time: d.event_time || null,
        hosted_at: d.hosted_at || null,
        venue: d.venue.trim() || null,
        dress_code: d.dress_code.trim() || null,
        bring: d.bring.split('\n').map((line) => line.trim()).filter(Boolean),
        invite_everyone: d.invite_everyone,
        design: JSON.stringify(buildEventInvitation({ content: words, region: tradition.region, withVenue: !!d.venue.trim() })),
      };
    }));
    return planService.plan(tradition.slug, stages);
  }, {
    key: () => 'plan',
    error: false, // shown on the review step
    invalidate: [['schedule'], ['tasks']],
    onSuccess: (res) => setResult(res.data),
    onError: (err) => {
      const errors = err.response?.data?.errors;
      setError((errors && Object.values(errors)[0]?.[0]) || err.response?.data?.message || 'The ceremonies couldn’t be planned. Please try again.');
    },
  });
  const creating = plan.pending;

  const startAgain = () => {
    setResult(null);
    setSlug('');
    setSelected(null);
    setDetails({});
    setStep(0);
    setSearchParams({}, { replace: true });
  };

  const canContinue = [!!tradition, chosenStages.length > 0, chosenStages.every((s) => details[s.key]?.event_date), true][step];

  const card = result ? {
    title: `Your ${tradition.name} Ceremonies Are Planned`,
    description: `${result.tasks_added > 0 ? `${result.tasks_added} to-dos added. ` : ''}Next: choose who comes to each, and make each invitation your own.`,
  } : [
    { title: 'Whose traditions are you following?', description: 'Plan one community now; come back to add the other family’s ceremonies too.' },
    { title: `Which ${tradition?.name} ceremonies will you hold?`, description: 'Suggestions from our traditions guide. Customs differ between clans and families — confirm the steps with your elders.' },
    { title: 'When and where?', description: 'You can change all of it later.' },
    { title: `Ready to plan ${chosenStages.length} ${chosenStages.length === 1 ? 'ceremony' : 'ceremonies'}` },
  ][step];

  return (
    <Page
      card={card}
      panel={result ? undefined : {
        id: 'plan-steps',
        title: 'Steps',
        items: STEPS.map((s, i) => ({ ...s, muted: i > step })),
        activeId: STEPS[step].id,
        // Back to any step you've done; Continue goes on.
        onChange: (id) => { const i = STEPS.findIndex((s) => s.id === id); if (i < step) setStep(i); },
      }}
      actions={result ? [
        { id: 'schedule', label: 'See the schedule', icon: CalendarDays, readOnly: true, onClick: () => navigate('/admin/dashboard/schedule') },
        { id: 'another', label: 'Plan another community', icon: Map, onClick: startAgain },
      ] : [
        step < 3
          ? { id: 'continue', label: 'Continue', icon: ChevronRight, variant: 'secondary', onClick: () => (step === 1 ? toDetails() : setStep(step + 1)), disabled: !canContinue }
          : { id: 'plan', label: `Plan ${chosenStages.length === 1 ? 'this ceremony' : 'these ceremonies'}`, icon: Check, variant: 'secondary', action: plan, disabled: !canEdit },
        { id: 'back', label: 'Back', icon: ChevronLeft, onClick: () => setStep(step - 1), hidden: step === 0, disabled: creating },
      ]}
      hero={(
        <AdminPageHero
          title="Plan it with Naoa"
          description="A community’s marriage traditions, as your events"
          breadcrumb={[{ label: 'Dashboard', path: '/admin/dashboard' }, { label: 'Schedule', path: '/admin/dashboard/schedule' }, { label: 'Plan traditions' }]}
        />
      )}
    >
        {result ? (
          <Done result={result} />
        ) : step === 0 ? (
            <div className="grid grid-cols-2 gap-2 @2xl:grid-cols-3">
              {TRADITIONS.map((t) => (
                <button
                  type="button"
                  key={t.slug}
                  onClick={() => pickCommunity(t.slug)}
                  aria-pressed={slug === t.slug}
                  className={`rounded-xl border px-3 py-2 text-left text-sm transition-colors ${slug === t.slug ? 'border-accent bg-accent/10 text-ink' : 'border-tone-200 text-body hover:border-accent'}`}
                >
                  <span className="block font-medium">{t.name}</span>
                  <span className="block text-xs text-tone-500">{t.region}</span>
                </button>
              ))}
            </div>
        ) : step === 1 ? (
            <ul className="space-y-2">
              {plannable.map((stage) => (
                <li key={stage.key}>
                  <label className={`flex cursor-pointer gap-3 rounded-xl border p-3 ${chosen[stage.key] ? 'border-accent bg-accent/5' : 'border-tone-200'}`}>
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={!!chosen[stage.key]}
                      onChange={(e) => setSelected({ ...chosen, [stage.key]: e.target.checked })}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-tone-800">{stage.name}</span>
                        <span className="text-sm text-tone-500">— {stage.meaning}</span>
                        {planned[stage.key] && <Badge tone="ok">Already in your plan</Badge>}
                        {stage.essential && <EssentialBadge />}
                        {isUnconfirmed(stage) && <UnconfirmedBadge />}
                      </span>
                      <span className="mt-1 block text-xs text-tone-500">Usually: {INVITEE_LABELS[stage.event.invitees]}{stage.event.hostedAt ? ` · ${HOSTED_AT_LABELS[stage.event.hostedAt]}` : ''}</span>
                      <span className="mt-1 block text-xs text-tone-500">{lineText(stage.points[0])}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
        ) : step === 2 ? (
          <>
            {chosenStages.map((stage) => {
              const d = details[stage.key];
              return (
                <Block key={stage.key} title={stage.name}>
                  <p className="text-sm text-tone-500">{stage.meaning} · usually {INVITEE_LABELS[stage.event.invitees].toLowerCase()}</p>
                  <div className="mt-4 grid grid-cols-1 gap-3 @xl:grid-cols-2">
                    <AdminInput label="Date" type="date" required value={d.event_date} onChange={(e) => setDetail(stage.key, 'event_date', e.target.value)} />
                    <AdminInput label="Start time (optional)" type="time" value={d.event_time} onChange={(e) => setDetail(stage.key, 'event_time', e.target.value)} />
                    <AdminSelect label="Where" value={d.hosted_at} onChange={(e) => setDetail(stage.key, 'hosted_at', e.target.value)}>
                      <option value="">Not decided</option>
                      {Object.entries(HOSTED_AT_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </AdminSelect>
                    <AdminInput label="Address (optional)" placeholder="Can be added later" value={d.venue} onChange={(e) => setDetail(stage.key, 'venue', e.target.value)} />
                    <AdminInput label="Dress code (optional)" value={d.dress_code} onChange={(e) => setDetail(stage.key, 'dress_code', e.target.value)} />
                    <AdminTextarea label="What guests bring (one per line)" rows={2} value={d.bring} onChange={(e) => setDetail(stage.key, 'bring', e.target.value)} />
                  </div>
                  <label className="mt-3 flex items-center gap-2 text-sm text-tone-700">
                    <input type="checkbox" checked={d.invite_everyone} onChange={(e) => setDetail(stage.key, 'invite_everyone', e.target.checked)} />
                    Invite everyone on the wedding-day guest list now
                  </label>
                  {!d.invite_everyone && <p className="mt-1 text-xs text-tone-500">You’ll choose who comes from this ceremony’s own guest list.</p>}
                </Block>
              );
            })}
          </>
        ) : (
          <>
            {essentialMissing.length > 0 && (
              <p role="note" className="mb-4 rounded-xl border border-amber-300 p-4 text-sm text-body">
                {essentialMissing.map((s) => s.name).join(', ')} {essentialMissing.length === 1 ? 'is' : 'are'} what Kenyan courts have required for a valid {tradition.name} customary marriage, and {essentialMissing.length === 1 ? 'isn’t' : 'aren’t'} in your plan. You can add {essentialMissing.length === 1 ? 'it' : 'them'} later — just don’t leave {essentialMissing.length === 1 ? 'it' : 'them'} out altogether.
              </p>
            )}
            <ul className="divide-y divide-tone-100 text-sm">
              {chosenStages.map((stage) => (
                <li key={stage.key} className="flex flex-wrap justify-between gap-2 py-2">
                  <span className="font-medium text-tone-800">{stage.name}{planned[stage.key] ? ' (update)' : ''}</span>
                  <span className="text-tone-500">
                    {formatEventDate(details[stage.key].event_date)}
                    {details[stage.key].invite_everyone ? ' · everyone invited' : ' · choose guests next'}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-4 rounded-xl border border-tone-200 p-4 text-sm text-tone-600">
              <p className="font-medium text-tone-700">Each gets a draft invitation in your site’s languages:</p>
              <ul className="mt-1 space-y-0.5">
                {languageCodes.map((code) => (
                  <li key={code}>{languageByCode(code)?.native ?? code} — {SOURCE_LABELS[wordingSource(code)]}</li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-tone-500">Ceremonies already in your plan keep the invitation you’ve designed; only their details are updated.</p>
            </div>
            {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
          </>
        )}
    </Page>
  );
}

/** What was planned, each with its guest list and its invitation. */
function Done({ result }) {
  return (
      <ul className="divide-y divide-tone-100">
        {result.events.map((event) => (
          <li key={event.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <span>
              <span className="block font-medium text-tone-800">{event.name}</span>
              <span className="block text-xs text-tone-500">
                {event.created ? 'New event' : 'Updated'}
                {event.invited > 0 && ` · ${event.invited} invited`}
                {event.design_saved && ' · draft invitation ready'}
              </span>
            </span>
            <span className="flex gap-2">
              <Button as={Link} to={`/admin/dashboard/guests?event=${event.id}`} size="sm" icon={Users}>Guest list</Button>
              <Button as={Link} to={`/admin/dashboard/design?event=${event.id}`} size="sm" icon={Palette}>Invitation</Button>
            </span>
          </li>
        ))}
      </ul>
  );
}
