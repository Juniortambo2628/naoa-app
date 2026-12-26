import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Armchair, Calendar, CalendarClock, CalendarPlus, Camera, Check, CheckCircle2, Download, Gift, Mail, MapPin, Minus, Plane, Plus, Sun, UserCheck } from 'lucide-react';
import i18n from '../../i18n';
import { Location, Polaroid, Table, Travel } from './GuestPreviewTools';

/**
 * A guest's view of Naoa on a phone you can actually use: their invitation,
 * the RSVP form, travel details, the programme, their table, the polaroid
 * camera, "where are you" and the gift registry. Interface
 * words come from the real translation files, so the language switch shows
 * exactly what guests see. Nothing here is saved.
 */
const GUEST = 'Wanjiru';
const COUPLE = 'Amina & Tom';

const GUEST_TABS = [
  { id: 'invitation', label: 'Invitation', icon: Mail, title: 'A personal invitation page', text: 'Greeted by name, with the date and venue, “add to calendar”, their invitation as a PDF and the dress-code colours.' },
  { id: 'rsvp', label: 'RSVP', icon: UserCheck, title: 'Replying takes seconds', text: 'Accept or decline, bring a plus-one if they’re allowed one, note any dietary needs and leave a message — no account needed.' },
  { id: 'travel', label: 'Travel', icon: Plane, title: 'A private travel folder for each guest', text: 'Their stay, their flight with live updates, how they’ll get to the venue, a local number and their tickets — kept in one place for their own reference. Only they see it, and flight changes are emailed to them alone.' },
  { id: 'programme', label: 'Programme', icon: CalendarClock, title: 'The day, hour by hour', text: 'On the day the programme shows what’s happening now and what’s next. Drag the clock to see it move.' },
  { id: 'table', label: 'My table', icon: Armchair, title: 'Their table, found in seconds', text: 'Each guest sees their own table and who’s sitting with them, and can look anyone up by name.' },
  { id: 'camera', label: 'Camera', icon: Camera, title: 'A polaroid camera for your gallery', text: 'Guests take a photo, add a caption, and it lands straight in your wedding gallery.' },
  { id: 'location', label: 'Where are you', icon: MapPin, title: '“Where are you?”, answered', text: 'Guests pin their spot at the venue so friends can find them — no back-and-forth calls trying to explain where they’re standing. Only if they choose to.' },
  { id: 'gifts', label: 'Gifts', icon: Gift, title: 'A registry that reserves', text: 'Guests reserve a gift so nobody doubles up, or give to a cash fund and watch it grow.' },
];

const PROGRAMME = [
  { at: 13 * 60, key: 'arrival' },
  { at: 14 * 60, key: 'ceremony' },
  { at: 15 * 60 + 30, key: 'photos' },
  { at: 16 * 60 + 30, key: 'cocktail' },
  { at: 18 * 60, key: 'dinner' },
  { at: 19 * 60 + 30, key: 'dance' },
  { at: 20 * 60 + 30, key: 'party' },
];

const clock = (minutes) => {
  const h = Math.floor(minutes / 60);
  const m = String(minutes % 60).padStart(2, '0');
  return `${((h + 11) % 12) + 1}:${m} ${h < 12 ? 'AM' : 'PM'}`;
};

const PALETTE = ['#2B221C', '#A67B5B', '#D9BFAE', '#7C8B6A'];

/** A stand-in QR code: a fixed pattern, drawn the way a printed invitation shows one. */
function QrMark() {
  const cells = useMemo(() => Array.from({ length: 81 }, (_, i) => ((i * 37) % 11) % 3 === 0 || i % 10 === 0), []);
  return (
    <div className="grid h-12 w-12 grid-cols-9 gap-px rounded bg-white p-1" aria-hidden="true">
      {cells.map((on, i) => <span key={i} className={on ? 'bg-ink' : ''} />)}
    </div>
  );
}

function Invitation({ go, note }) {
  return (
    <div className="space-y-3">
      <div className="inline-flex items-center gap-1.5 rounded-full bg-positive/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-positive-dark">
        <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Official invitation
      </div>
      <div className="font-serif text-2xl leading-tight text-ink">Hi {GUEST},<br /><span className="text-accent">You’re invited!</span></div>

      <div className="rounded-xl border border-line bg-paper p-4 text-center shadow-sm">
        <div className="mx-auto border border-ink/70 px-3 py-4">
          <div className="font-serif text-xl tracking-[0.3em] text-ink">A <span className="text-accent-soft">|</span> T</div>
          <div className="mt-2 text-[9px] uppercase tracking-[0.35em] text-soft">Save the date</div>
          <div className="mt-2 font-serif text-sm italic text-body">{COUPLE}<br />are getting married</div>
          <div className="mt-2 text-[10px] text-soft">12 · 12 · 2026</div>
          <div className="mt-3 flex justify-center"><QrMark /></div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {[[Calendar, 'When', 'Sat 12 Dec, 2:00 PM'], [MapPin, 'Where', 'The Garden Pavilion']].map(([icon, label, value]) => {
          const Icon = icon;
          return (
          <div key={label} className="rounded-xl border border-line bg-white p-3">
            <Icon className="h-4 w-4 text-positive" aria-hidden="true" />
            <div className="mt-1.5 text-[11px] font-bold italic text-body">{label}</div>
            <div className="text-[11px] text-soft">{value}</div>
          </div>
          );
        })}
      </div>

      <button type="button" onClick={() => go('rsvp')} className="w-full rounded-full bg-ink py-2.5 text-xs font-semibold text-white">Respond to RSVP →</button>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => note('Added to your calendar — the real page downloads the event.')} className="inline-flex items-center justify-center gap-1.5 rounded-full border border-line-strong py-2 text-[11px] font-semibold text-body">
          <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" /> Add to calendar
        </button>
        <button type="button" onClick={() => note('Saved — the real page downloads your personal invitation as a PDF.')} className="inline-flex items-center justify-center gap-1.5 rounded-full border border-line-strong py-2 text-[11px] font-semibold text-body">
          <Download className="h-3.5 w-3.5" aria-hidden="true" /> Invitation PDF
        </button>
      </div>

      <div className="rounded-xl border border-line bg-white p-3">
        <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent">Dress code</div>
        <div className="mt-2 flex gap-1.5">{PALETTE.map((c) => <span key={c} className="h-6 w-6 rounded-full border border-black/5" style={{ backgroundColor: c }} />)}</div>
      </div>

      <div className="grid grid-cols-2 gap-2 text-[10px] text-body">
        {[[MapPin, 'Where are you?', 'location'], [Plane, 'My travel details', 'travel'], [Armchair, 'My table', 'table'], [Camera, 'Snap a polaroid', 'camera']].map(([icon, label, to]) => {
          const Icon = icon;
          return (
            <button key={label} type="button" onClick={() => go(to)} className="flex items-center gap-2 rounded-xl bg-tint px-2.5 py-2.5 text-left font-medium">
              <Icon className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />{label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Rsvp({ t }) {
  const [attending, setAttending] = useState(null);
  const [extra, setExtra] = useState(0);
  const [diet, setDiet] = useState('');
  const [sent, setSent] = useState(false);

  if (sent) {
    return (
      <div className="flex flex-col items-center py-10 text-center">
        <div className="grid h-14 w-14 place-items-center rounded-full bg-positive/15 text-positive-dark"><Check className="h-7 w-7" aria-hidden="true" /></div>
        <div className="mt-4 font-serif text-2xl text-ink">{t('rsvp.thank_you')}</div>
        <div className="mt-2 text-xs leading-relaxed text-soft">{t('rsvp.success_message')}</div>
        <div className="mt-3 rounded-full bg-tint px-3 py-1 text-[11px] text-body">
          {attending ? `✓ ${t('rsvp.attending_yes')}${extra ? ' · +1' : ''}${diet ? ` · ${diet}` : ''}` : t('rsvp.attending_no')}
        </div>
        <button type="button" onClick={() => setSent(false)} className="mt-6 text-[11px] font-semibold text-accent underline">Change my answer</button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <div className="font-serif text-2xl text-ink">{t('rsvp.welcome_user', { name: GUEST })}</div>
        <div className="mt-1 text-xs text-soft">{t('rsvp.love_to_hear')}</div>
      </div>
      <fieldset>
        <legend className="text-[11px] font-semibold text-body">{t('rsvp.attending_label')}</legend>
        <div className="mt-2 grid gap-2">
          {[[true, t('rsvp.attending_yes')], [false, t('rsvp.attending_no')]].map(([value, label]) => (
            <button
              key={label}
              type="button"
              aria-pressed={attending === value}
              onClick={() => setAttending(value)}
              className={`rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition-colors ${attending === value ? 'border-ink bg-ink text-white' : 'border-line bg-white text-body'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </fieldset>
      {attending && (
        <>
          <div className="flex items-center justify-between rounded-xl border border-line bg-white px-3 py-2">
            <span className="text-[11px] font-semibold text-body">{t('rsvp.guests_label', { count: 1 })}</span>
            <span className="flex items-center gap-2">
              <button type="button" aria-label="One fewer guest" disabled={extra === 0} onClick={() => setExtra(0)} className="grid h-6 w-6 place-items-center rounded-full bg-tint disabled:opacity-40"><Minus className="h-3 w-3" aria-hidden="true" /></button>
              <span className="w-3 text-center text-sm tabular-nums">{extra}</span>
              <button type="button" aria-label="One more guest" disabled={extra === 1} onClick={() => setExtra(1)} className="grid h-6 w-6 place-items-center rounded-full bg-tint disabled:opacity-40"><Plus className="h-3 w-3" aria-hidden="true" /></button>
            </span>
          </div>
          <label className="block">
            <span className="text-[11px] font-semibold text-body">{t('rsvp.dietary_label', 'Dietary Requirements')}</span>
            <input value={diet} onChange={(e) => setDiet(e.target.value)} placeholder="e.g. vegetarian, no nuts" className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2 text-xs text-ink outline-none focus:border-accent" />
          </label>
        </>
      )}
      <label className="block">
        <span className="text-[11px] font-semibold text-body">{t('rsvp.message_label')}</span>
        <textarea rows={2} placeholder={t('rsvp.message_placeholder')} className="mt-1.5 w-full resize-none rounded-xl border border-line bg-white px-3 py-2 text-xs text-ink outline-none focus:border-accent" />
      </label>
      <button type="button" disabled={attending === null} onClick={() => setSent(true)} className="w-full rounded-full bg-ink py-2.5 text-xs font-semibold text-white disabled:opacity-40">{t('rsvp.submit_button')}</button>
    </div>
  );
}

function Programme({ t }) {
  const [now, setNow] = useState(15 * 60 + 45);
  const current = PROGRAMME.reduce((found, item, i) => (item.at <= now ? i : found), -1);
  return (
    <div>
      <div className="font-serif text-2xl text-ink">{t('programme.title')}</div>
      <label className="mt-3 block rounded-xl bg-ink p-3 text-white">
        <span className="flex items-center justify-between text-[10px] uppercase tracking-[0.2em] text-white/70">
          <span>Try the day</span><span className="font-semibold tracking-normal text-white">{clock(now)}</span>
        </span>
        <input type="range" min={12 * 60} max={22 * 60} step={15} value={now} onChange={(e) => setNow(Number(e.target.value))} className="mt-2 w-full accent-accent-soft" aria-label="Time of day" />
      </label>
      <ol className="mt-3 space-y-1.5">
        {PROGRAMME.map((item, i) => {
          const state = i < current ? 'past' : i === current ? 'now' : i === current + 1 ? 'next' : 'later';
          return (
            <li key={item.key} className={`rounded-xl border px-3 py-2 transition-colors ${state === 'now' ? 'border-accent bg-tint' : 'border-line bg-white'} ${state === 'past' ? 'opacity-45' : ''}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold tabular-nums text-accent">{clock(item.at)}</span>
                {state === 'now' && <span className="rounded-full bg-accent px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">{t('programme.happening_now')}</span>}
                {state === 'next' && <span className="text-[9px] font-bold uppercase tracking-wider text-muted">Next</span>}
              </div>
              <div className="text-xs font-semibold text-ink">{t(`programme.timeline.${item.key}_title`)}</div>
              {state === 'now' && <div className="mt-0.5 text-[11px] leading-snug text-soft">{t(`programme.timeline.${item.key}_desc`)}</div>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Gifts({ t }) {
  const [reserved, setReserved] = useState([]);
  const [fund, setFund] = useState(38000);
  const goal = 100000;
  const items = [['Dinner set for eight', 'KES 18,500'], ['Cast-iron sufuria set', 'KES 9,200'], ['Picnic basket', 'KES 6,000']];
  return (
    <div className="space-y-3">
      <div className="font-serif text-2xl text-ink">{t('gifts.page_title')}</div>
      <div className="rounded-xl border border-line bg-white p-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-ink">Honeymoon fund</span>
          <span className="rounded-full bg-tint px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-accent">{t('gifts.cash_fund_badge')}</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-tint">
          <motion.div className="h-full rounded-full bg-accent" animate={{ width: `${Math.min(100, (fund / goal) * 100)}%` }} />
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[11px] text-soft">
          <span>KES {fund.toLocaleString('en-KE')} {t('gifts.raised')}</span>
          <button type="button" onClick={() => setFund((f) => Math.min(goal, f + 1000))} className="rounded-full bg-ink px-3 py-1 text-[10px] font-semibold text-white">{t('gifts.btn_contribute')} 1,000</button>
        </div>
      </div>
      {items.map(([name, price]) => {
        const mine = reserved.includes(name);
        return (
          <div key={name} className="flex items-center gap-3 rounded-xl border border-line bg-white p-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-tint"><Gift className="h-4 w-4 text-accent" aria-hidden="true" /></div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-ink">{name}</div>
              <div className="text-[11px] text-muted">{price}</div>
            </div>
            <button
              type="button"
              aria-pressed={mine}
              onClick={() => setReserved(mine ? reserved.filter((x) => x !== name) : [...reserved, name])}
              className={`rounded-full px-3 py-1 text-[10px] font-semibold ${mine ? 'bg-positive/15 text-positive-dark' : 'bg-ink text-white'}`}
            >
              {mine ? `✓ ${t('gifts.btn_reserved')}` : t('gifts.btn_reserve')}
            </button>
          </div>
        );
      })}
    </div>
  );
}

const SCREENS = { invitation: Invitation, rsvp: Rsvp, travel: Travel, programme: Programme, table: Table, camera: Polaroid, location: Location, gifts: Gifts };

/** The tabs on the left, the working phone on the right. */
export default function GuestPreview() {
  const [tab, setTab] = useState('invitation');
  const [lang, setLang] = useState('en');
  const [toast, setToast] = useState('');
  const t = useMemo(() => i18n.getFixedT(lang), [lang]);
  const Screen = SCREENS[tab];

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(''), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
      <div className="min-w-0 lg:col-span-5">
        <div role="tablist" aria-label="What guests see" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0">
          {GUEST_TABS.map((item, i) => {
            const on = item.id === tab;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`guest-tab-${item.id}`}
                aria-selected={on}
                aria-controls="guest-screen"
                onClick={() => setTab(item.id)}
                className={`shrink-0 rounded-2xl px-4 py-3 text-left transition-colors lg:px-5 lg:py-3 ${on ? 'bg-surface shadow-[0_20px_50px_-30px_color-mix(in_srgb,var(--okjt-shadow,var(--color-ink))_50%,transparent)]' : 'hover:bg-white/50'}`}
              >
                <span className="flex items-center gap-3">
                  <span className="text-xs font-semibold tabular-nums text-accent">{String(i + 1).padStart(2, '0')}</span>
                  <span className={`text-sm font-semibold lg:text-base ${on ? 'text-ink' : 'text-soft'}`}>
                    <span className="lg:hidden">{item.label}</span><span className="hidden lg:inline">{item.title}</span>
                  </span>
                </span>
                {on && <span className="mt-2 hidden pl-8 text-sm leading-relaxed text-soft lg:block">{item.text}</span>}
              </button>
            );
          })}
        </div>
        <div className="mt-4 text-sm leading-relaxed text-soft lg:hidden">{GUEST_TABS.find((x) => x.id === tab).text}</div>
        <div className="mt-6 flex items-center gap-2 text-xs text-muted lg:pl-6">
          <Sun className="h-3.5 w-3.5 text-accent-soft" aria-hidden="true" /> Try it — tap anything on the phone. Nothing is sent.
        </div>
      </div>

      <div className="min-w-0 lg:col-span-7">
        <div className="stay-light relative mx-auto w-full max-w-[19rem]">
          <div className="absolute -inset-10 -z-10 rounded-full bg-line-strong/60 blur-3xl" aria-hidden="true" />
          <div className="relative aspect-[9/19] overflow-hidden rounded-[2.6rem] border-[8px] border-ink bg-paper shadow-[0_50px_90px_-30px_color-mix(in_srgb,var(--okjt-shadow,var(--color-ink))_70%,transparent)]">
            <div className="absolute left-1/2 top-2 z-20 h-5 w-20 -translate-x-1/2 rounded-full bg-ink" aria-hidden="true" />
            <div className="flex h-full flex-col">
              <div className="flex items-center justify-between border-b border-line bg-white/90 px-4 pb-2.5 pt-9">
                <span className="font-serif text-sm text-ink">{COUPLE}</span>
                <div className="flex rounded-full bg-tint p-0.5 text-[10px] font-semibold" role="group" aria-label="Language">
                  {[['en', 'EN'], ['sw', 'SW']].map(([code, label]) => (
                    <button key={code} type="button" aria-pressed={lang === code} onClick={() => setLang(code)} className={`rounded-full px-2 py-0.5 ${lang === code ? 'bg-white text-ink shadow-sm' : 'text-muted'}`}>{label}</button>
                  ))}
                </div>
              </div>
              <div id="guest-screen" role="tabpanel" aria-labelledby={`guest-tab-${tab}`} className="flex-1 overflow-y-auto px-4 py-4 [scrollbar-width:thin]">
                <AnimatePresence mode="wait">
                  <motion.div key={tab} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.25 }}>
                    <Screen t={t} go={setTab} note={setToast} />
                  </motion.div>
                </AnimatePresence>
              </div>
              <nav className="flex gap-1 overflow-x-auto border-t border-line bg-white px-2 pb-4 pt-2 [scrollbar-width:none]" aria-label="Guest pages">
                {GUEST_TABS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button key={item.id} type="button" onClick={() => setTab(item.id)} aria-current={item.id === tab ? 'page' : undefined} className={`flex w-14 shrink-0 flex-col items-center gap-0.5 rounded-lg py-1 text-[9px] font-semibold ${item.id === tab ? 'text-ink' : 'text-faint'}`}>
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      <span className="truncate">{item.id === 'rsvp' ? t('nav.rsvp') : item.id === 'programme' ? t('nav.programme') : item.id === 'gifts' ? t('nav.gifts') : item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <AnimatePresence>
              {toast && (
                <motion.div role="status" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} className="absolute inset-x-3 bottom-16 z-30 rounded-xl bg-ink px-3 py-2.5 text-[11px] leading-snug text-white shadow-lg">
                  {toast}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
