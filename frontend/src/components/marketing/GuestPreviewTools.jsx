import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BedDouble, Camera, Car, Check, Lock, MapPin, Navigation, Plane, Search, Ticket } from 'lucide-react';
import { Photo } from '@okjt/site';
import { usePlaces } from '../../hooks/useSitePhotos';

/**
 * The guest tools behind the invitation page's quick actions — travel
 * details, find my table, the polaroid camera and "where are you" — as
 * working screens for the guest preview on the home page. Nothing is saved.
 */
const GUEST = 'Wanjiru';

const field = 'mt-1 w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-ink outline-none focus:border-accent';
const label = 'block text-[10px] font-semibold uppercase tracking-[0.12em] text-muted';
const primary = 'w-full rounded-full bg-ink py-2.5 text-xs font-semibold text-white disabled:opacity-40';

function Done({ title, text, onBack }) {
  return (
    <div className="flex flex-col items-center py-8 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-full bg-positive/15 text-positive-dark"><Check className="h-7 w-7" aria-hidden="true" /></div>
      <div className="mt-4 font-serif text-2xl text-ink">{title}</div>
      <div className="mt-2 text-xs leading-relaxed text-soft">{text}</div>
      <button type="button" onClick={onBack} className="mt-6 text-[11px] font-semibold text-accent underline">Change it</button>
    </div>
  );
}

const TRANSPORT = ['Rental car', 'Taxi', 'Uber / Bolt', 'Public transport', 'Shuttle'];

/** A flight's day, step by step: each "refresh" moves it on, as live updates would. */
const FLIGHT_EVENTS = [
  { at: '06:40', status: 'Scheduled', text: 'Departs Nairobi (NBO) 07:30, arrives Kisumu (KIS) 08:25' },
  { at: '07:05', status: 'Boarding', text: 'Gate 14 — boarding has started' },
  { at: '07:34', status: 'Departed', text: 'Left Nairobi 4 minutes late' },
  { at: '08:22', status: 'Landed', text: 'Landed in Kisumu — welcome!' },
];

function Section({ icon, title, children }) {
  const Icon = icon;
  return (
    <section className="rounded-xl border border-line bg-white p-3">
      <div className="flex items-center gap-2 text-xs font-semibold text-ink">{Icon && <Icon className="h-4 w-4 text-accent" aria-hidden="true" />}{title}</div>
      {children}
    </section>
  );
}

/**
 * My travel details: the guest's own reference for the trip — where they're
 * staying, their flight with live updates, getting to the venue, a local
 * number and their tickets. Only the guest sees it; flight updates are emailed to them alone.
 */
export function Travel() {
  const [flight, setFlight] = useState('KQ 652');
  const [step, setStep] = useState(-1); // -1 = not looked up yet
  const [transport, setTransport] = useState('Shuttle');
  const [ticket, setTicket] = useState(false);
  const [saved, setSaved] = useState(false);
  const status = FLIGHT_EVENTS[step];

  if (saved) return <Done title="Saved for you" text="Your stay, flight, transport and tickets are kept here for you to check any time. Only you can see them." onBack={() => setSaved(false)} />;

  return (
    <div className="space-y-3">
      <div className="font-serif text-2xl text-ink">My travel details</div>
      <div className="flex items-start gap-2 rounded-xl bg-tint px-3 py-2 text-[11px] text-body">
        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
        Just for you — everything for your trip in one place. Only you can see it.
      </div>

      <Section icon={BedDouble} title="Where I’m staying">
        <label className="mt-2 block"><span className={label}>Hotel or home</span><input defaultValue="Lakeside Lodge, Kisumu" className={field} /></label>
        <label className="mt-2 block"><span className={label}>Booking reference</span><input defaultValue="LL-20481" className={field} /></label>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <label className="block"><span className={label}>Check in</span><input type="date" defaultValue="2026-12-11" className={field} /></label>
          <label className="block"><span className={label}>Check out</span><input type="date" defaultValue="2026-12-13" className={field} /></label>
        </div>
      </Section>

      <Section icon={Plane} title="My flight">
        <div className="mt-2 flex gap-2">
          <label className="block flex-1"><span className={label}>Flight number</span><input value={flight} onChange={(e) => { setFlight(e.target.value); setStep(-1); }} className={field} /></label>
          <button type="button" onClick={() => setStep((n) => Math.min(FLIGHT_EVENTS.length - 1, n + 1))} disabled={!flight.trim() || step === FLIGHT_EVENTS.length - 1} className="mt-4 self-end rounded-lg bg-tint px-3 py-1.5 text-[11px] font-semibold text-ink disabled:opacity-40">
            {step < 0 ? 'Look up' : 'Refresh'}
          </button>
        </div>
        <AnimatePresence>
          {status && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="overflow-hidden">
              <div className="mt-2 rounded-lg bg-positive/10 px-3 py-2 text-[11px] text-ink">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{flight.toUpperCase()} · NBO → KIS</span>
                  <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase text-white ${status.status === 'Landed' ? 'bg-positive-dark' : 'bg-positive'}`}>{status.status}</span>
                </div>
                <ol className="mt-2 space-y-1 border-l border-positive/40 pl-2.5" aria-label="Live flight updates">
                  {FLIGHT_EVENTS.slice(0, step + 1).reverse().map((e) => (
                    <li key={e.at}><span className="font-semibold tabular-nums">{e.at}</span> <span className="text-body">{e.text}</span></li>
                  ))}
                </ol>
                <div className="mt-2 text-[10px] text-soft">Live updates, checked every 30 minutes — we’ll email you if it’s delayed, cancelled or lands. (Sample)</div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Section>

      <Section icon={Car} title="Getting to the venue">
        <div className="mt-2 flex flex-wrap gap-1.5">
          {TRANSPORT.map((t) => (
            <button key={t} type="button" aria-pressed={transport === t} onClick={() => setTransport(t)} className={`rounded-full px-2.5 py-1 text-[11px] ${transport === t ? 'bg-ink text-white' : 'bg-tint text-body'}`}>{t}</button>
          ))}
        </div>
        <label className="mt-2 block"><span className={label}>My local phone number</span><input defaultValue="+254 712 345 678" className={field} /></label>
      </Section>

      <Section icon={Ticket} title="My tickets">
        {ticket ? (
          <div className="mt-2 flex items-center justify-between rounded-lg bg-tint px-3 py-2 text-[11px]">
            <span className="font-semibold text-ink">boarding-pass-KQ652.pdf</span>
            <button type="button" onClick={() => setTicket(false)} className="text-accent-strong underline">Remove</button>
          </div>
        ) : (
          <button type="button" onClick={() => setTicket(true)} className="mt-2 w-full rounded-lg border border-dashed border-line-strong py-2 text-[11px] font-semibold text-soft">Add a boarding pass or ticket</button>
        )}
      </Section>

      <button type="button" onClick={() => setSaved(true)} className={primary}>Save my travel details</button>
    </div>
  );
}

const TABLES = [
  { name: 'Table 1', guests: ['Mama Amina', 'Baba Amina', 'Shosho Wairimu', 'Uncle Kamau'] },
  { name: 'Table 4', guests: [GUEST, 'Achieng’', 'Brian', 'Faith', 'Otieno', 'Njeri'] },
  { name: 'Table 7', guests: ['Tom’s workmates', 'Kevin', 'Mercy', 'Daudi'] },
];

/** Find my table: search a name, see the table and who else sits there. */
export function Table() {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const shown = TABLES.filter((t) => !q || t.name.toLowerCase().includes(q) || t.guests.some((g) => g.toLowerCase().includes(q)));
  const mine = TABLES[1];

  return (
    <div className="space-y-3">
      <div className="font-serif text-2xl text-ink">Your table</div>
      <div className="flex items-center gap-4 rounded-xl bg-ink p-3 text-white">
        <div className="relative h-20 w-20 shrink-0" aria-hidden="true">
          <div className="absolute inset-4 grid place-items-center rounded-full bg-white/10 text-[10px] font-semibold">4</div>
          {mine.guests.map((g, i) => {
            const angle = (i / mine.guests.length) * 2 * Math.PI - Math.PI / 2;
            return <span key={g} className={`absolute h-3.5 w-3.5 rounded-full ${g === GUEST ? 'bg-accent-soft ring-2 ring-white' : 'bg-white/40'}`} style={{ left: `${50 + 42 * Math.cos(angle)}%`, top: `${50 + 42 * Math.sin(angle)}%`, transform: 'translate(-50%,-50%)' }} />;
          })}
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-[0.2em] text-white/60">{GUEST}, you’re at</div>
          <div className="font-serif text-2xl">Table 4</div>
          <div className="text-[11px] text-white/70">with {mine.guests.length - 1} friends from university</div>
        </div>
      </div>
      <label className="relative block">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" aria-hidden="true" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a table or a guest…" aria-label="Find a table or a guest" className={`${field} mt-0 pl-8`} />
      </label>
      <ul className="space-y-2">
        {shown.map((t) => (
          <li key={t.name} className={`rounded-xl border p-3 ${t === mine ? 'border-accent bg-tint' : 'border-line bg-white'}`}>
            <div className="text-xs font-semibold text-ink">{t.name}</div>
            <div className="mt-1 text-[11px] leading-snug text-soft">
              {t.guests.map((g, i) => <span key={g} className={g.toLowerCase().includes(q) && q ? 'font-semibold text-ink' : ''}>{g}{i < t.guests.length - 1 ? ', ' : ''}</span>)}
            </div>
          </li>
        ))}
        {shown.length === 0 && <li className="py-4 text-center text-[11px] text-muted">No table or guest matching “{query}”.</li>}
      </ul>
    </div>
  );
}

/** Snap a polaroid: take a photo, add a caption, send it to the couple's gallery. */
export function Polaroid() {
  const place = usePlaces();
  const [stage, setStage] = useState('ready'); // ready → taken → sent
  const [caption, setCaption] = useState('');
  const [flash, setFlash] = useState(false);

  const take = () => {
    setFlash(true);
    setTimeout(() => { setFlash(false); setStage('taken'); }, 250);
  };

  if (stage === 'sent') return <Done title="Added to the gallery!" text="Your photo is in Amina and Tom’s gallery, with your caption, for everyone to enjoy." onBack={() => { setStage('ready'); setCaption(''); }} />;

  return (
    <div className="space-y-3">
      <div className="font-serif text-2xl text-ink">Snap a polaroid</div>
      <div className="mx-auto w-[85%] rotate-[-2deg] bg-white p-2.5 pb-8 shadow-[0_15px_30px_-15px_color-mix(in_srgb,var(--okjt-shadow,var(--color-ink))_60%,transparent)]">
        <div className="relative aspect-square overflow-hidden bg-ink">
          {stage === 'taken'
            ? <Photo image={place('polaroid')} width={500} />
            : <div className="grid h-full place-items-center text-white/60"><Camera className="h-8 w-8" aria-hidden="true" /></div>}
          <AnimatePresence>{flash && <motion.div initial={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-white" />}</AnimatePresence>
        </div>
        <div className="mt-2 text-center font-serif text-sm italic text-body">{caption || (stage === 'taken' ? 'Add a caption below' : 'Point, shoot, share')}</div>
      </div>
      {stage === 'ready' ? (
        <button type="button" onClick={take} className={`${primary} inline-flex items-center justify-center gap-2`}><Camera className="h-4 w-4" aria-hidden="true" /> Take photo</button>
      ) : (
        <>
          <input value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={40} placeholder="Add a short caption (optional)" aria-label="Caption" className={field} />
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setStage('ready')} className="rounded-full border border-line-strong py-2.5 text-xs font-semibold text-body">Retake</button>
            <button type="button" onClick={() => setStage('sent')} className={primary}>Add to gallery</button>
          </div>
        </>
      )}
    </div>
  );
}

const ZONES = [['entrance', 'Entrance', '🚪'], ['ceremony', 'Ceremony area', '💒'], ['reception', 'Reception', '🥂'], ['dance', 'Dance floor', '💃'], ['bar', 'Bar', '🍸'], ['photo', 'Photo booth', '📸']];

/** Other guests who have pinned where they are, for the guest map. */
const PINNED = [
  { name: 'Achieng’', zone: 'bar', x: 70, y: 30 },
  { name: 'Brian', zone: 'dance', x: 30, y: 74 },
  { name: 'Auntie Njeri', zone: 'ceremony', x: 22, y: 28 },
];
const SPOTS = { entrance: [12, 80], ceremony: [24, 22], reception: [58, 52], dance: [52, 76], bar: [74, 24], photo: [84, 70] };
const zoneName = (id) => ZONES.find(([z]) => z === id)?.[1];

/**
 * Where are you: pin your spot at the venue so other guests can find you —
 * no back-and-forth calls trying to explain where you're standing.
 */
export function Location() {
  const [zone, setZone] = useState(null);
  const [gps, setGps] = useState(false);
  const [pinned, setPinned] = useState(false);
  const mine = gps ? [50, 40] : SPOTS[zone];

  return (
    <div className="space-y-3">
      <div className="font-serif text-2xl text-ink">Where are you?</div>
      <div className="text-xs text-soft">Pin your spot so friends at the wedding can find you — no back-and-forth calls trying to explain where you are.</div>

      <div className="relative h-36 overflow-hidden rounded-xl bg-line" role="img" aria-label={`Venue map: ${PINNED.map((p) => `${p.name} at the ${zoneName(p.zone)?.toLowerCase()}`).join(', ')}${pinned ? `, and you at the ${gps ? 'spot you dropped' : zoneName(zone)?.toLowerCase()}` : ''}`}>
        <div className="absolute inset-0 opacity-60" style={{ backgroundImage: 'linear-gradient(90deg,#fff 1px,transparent 1px),linear-gradient(#fff 1px,transparent 1px)', backgroundSize: '22px 22px' }} />
        {PINNED.map((p) => (
          <span key={p.name} className="absolute flex -translate-x-1/2 -translate-y-full flex-col items-center" style={{ left: `${p.x}%`, top: `${p.y}%` }}>
            <span className="rounded-full bg-white px-1.5 py-0.5 text-[9px] font-semibold text-body shadow">{p.name}</span>
            <MapPin className="h-4 w-4 text-accent-strong" />
          </span>
        ))}
        {pinned && mine && (
          <motion.span initial={{ y: -12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="absolute flex -translate-x-1/2 -translate-y-full flex-col items-center" style={{ left: `${mine[0]}%`, top: `${mine[1]}%` }}>
            <span className="rounded-full bg-ink px-1.5 py-0.5 text-[9px] font-semibold text-white shadow">You</span>
            <MapPin className="h-5 w-5 text-positive-dark" />
          </motion.span>
        )}
      </div>

      {pinned ? (
        <>
          <div className="rounded-xl bg-positive/10 p-3 text-[11px] text-ink">
            <div className="font-semibold">You’re pinned {gps ? 'where you’re standing' : `at the ${zoneName(zone)?.toLowerCase()}`}.</div>
            <div className="mt-0.5 text-body">Other guests can see you on the map. Move your pin as you move around.</div>
          </div>
          <ul className="space-y-1 text-[11px] text-body">
            {PINNED.map((p) => <li key={p.name} className="flex justify-between rounded-lg bg-white px-3 py-1.5"><span className="font-semibold">{p.name}</span><span>{zoneName(p.zone)}</span></li>)}
          </ul>
          <button type="button" onClick={() => setPinned(false)} className="w-full rounded-full border border-line-strong py-2.5 text-xs font-semibold text-body">Move my pin</button>
        </>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-1.5">
            {ZONES.map(([id, name, icon]) => (
              <button key={id} type="button" aria-pressed={zone === id && !gps} onClick={() => { setZone(id); setGps(false); }} className={`flex flex-col items-center gap-0.5 rounded-xl border-2 p-2 text-[10px] ${zone === id && !gps ? 'border-accent bg-tint font-semibold text-ink' : 'border-line bg-white text-body'}`}>
                <span aria-hidden="true">{icon}</span>{name}
              </button>
            ))}
          </div>
          <button type="button" aria-pressed={gps} onClick={() => setGps((v) => !v)} className={`flex w-full items-center gap-3 rounded-xl border-2 p-2.5 text-left ${gps ? 'border-positive bg-positive/10' : 'border-line bg-white'}`}>
            <Navigation className={`h-4 w-4 ${gps ? 'text-positive-dark' : 'text-faint'}`} aria-hidden="true" />
            <span>
              <span className="block text-xs font-semibold text-ink">Drop a pin where I’m standing</span>
              <span className="block text-[10px] text-muted">Uses your phone’s location — drag it to adjust</span>
            </span>
          </button>
          <button type="button" disabled={!zone && !gps} onClick={() => setPinned(true)} className={primary}>Pin my location</button>
        </>
      )}
    </div>
  );
}
