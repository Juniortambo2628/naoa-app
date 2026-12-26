import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BookHeart, CalendarDays, Clock, Gift, Globe, HelpCircle, Images, Mail, MessageSquareHeart, Music, PartyPopper, Timer, UserCheck } from 'lucide-react';
import { Photo } from '@okjt/site';
import { SITE_MODULES } from '../../config/marketing';
import { usePlaces } from '../../hooks/useSitePhotos';

/**
 * "Switch on only what you need", hands-on: a switch for each website module
 * beside a small wedding website that gains or loses that part as you flip it.
 */
const PREVIEW = {
  'Welcome photo': { icon: PartyPopper },
  'Our story': { icon: BookHeart, page: 'Our story', text: 'We met at a friend’s wedding in Naivasha…' },
  Countdown: { icon: Timer },
  'Order of the day': { icon: Clock, text: '2:00 PM ceremony · 6:00 PM dinner · 8:30 PM party' },
  'All your events': { icon: CalendarDays, page: 'Events', text: 'Ruracio · Church wedding · Reception' },
  'Replies (RSVP)': { icon: UserCheck, page: 'RSVP', text: 'Kindly reply by 1 November' },
  'Questions & answers': { icon: HelpCircle, page: 'FAQ', text: 'Is there parking? Can I bring my children?' },
  'Photo gallery': { icon: Images, page: 'Gallery' },
  'Gift list': { icon: Gift, page: 'Gifts', text: 'Honeymoon fund · Dinner set · Picnic basket' },
  'Song requests': { icon: Music, page: 'Songs', text: 'Request the song that gets you dancing' },
  Guestbook: { icon: MessageSquareHeart, page: 'Guestbook', text: '“Congratulations, you two!” — Auntie Njeri' },
  'Contact us': { icon: Mail, page: 'Contact', text: 'Questions? Message the couple' },
  'Choice of language': { icon: Globe },
};

const STARTER = ['Welcome photo', 'Our story', 'Countdown', 'Replies (RSVP)', 'Photo gallery', 'Gift list', 'Choice of language'];

function Switch({ on, label, onToggle }) {
  const Icon = PREVIEW[label]?.icon;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onToggle}
      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm transition-colors ${on ? 'bg-white/70 text-ink' : 'text-body hover:bg-white/30'}`}
    >
      {Icon && <Icon className={`h-4 w-4 shrink-0 ${on ? 'text-accent-strong' : 'text-body/50'}`} aria-hidden="true" />}
      <span className="flex-1 font-medium">{label}</span>
      <span className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${on ? 'bg-ink' : 'bg-ink/20'}`} aria-hidden="true">
        <span className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-[1.15rem]' : 'translate-x-1'}`} />
      </span>
    </button>
  );
}

/** A tile in the preview site, fading in and out as its module is switched. */
function Tile({ children, className = '' }) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.92 }}
      transition={{ duration: 0.25 }}
      className={`rounded-xl border border-line bg-white p-3 ${className}`}
    >
      {children}
    </motion.div>
  );
}

function PreviewSite({ on }) {
  const place = usePlaces();
  const pages = SITE_MODULES.filter((m) => on.has(m) && PREVIEW[m].page);
  const sections = SITE_MODULES.filter((m) => on.has(m) && PREVIEW[m].text && m !== 'Our story');
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl bg-paper shadow-[0_30px_60px_-30px_color-mix(in_srgb,var(--okjt-shadow,var(--color-ink))_60%,transparent)]">
      <div className="flex items-center gap-2 border-b border-line bg-white px-3 py-2" aria-hidden="true">
        <span className="h-2 w-2 rounded-full bg-[#E8C4B8]" /><span className="h-2 w-2 rounded-full bg-line" /><span className="h-2 w-2 rounded-full bg-[#C5D4B9]" />
        <span className="ml-2 truncate rounded-full bg-tint px-2.5 py-0.5 text-[10px] text-muted">naoa.okjtech.co.ke/w/amina-tom</span>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line bg-white/80 px-4 py-2.5 text-[11px]">
        <span className="mr-auto font-serif text-sm text-ink">Amina & Tom</span>
        <AnimatePresence initial={false}>
          {pages.map((m) => (
            <motion.span key={m} layout initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} className="text-soft">{PREVIEW[m].page}</motion.span>
          ))}
          {on.has('Choice of language') && (
            <motion.span key="lang" layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="rounded-full bg-tint px-2 py-0.5 font-semibold text-body">EN · SW · KI</motion.span>
          )}
        </AnimatePresence>
      </div>

      <div className="flex-1 space-y-2.5 overflow-hidden p-3">
        <AnimatePresence initial={false} mode="popLayout">
          {on.has('Welcome photo') && (
            <motion.div key="hero" layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="relative h-32 overflow-hidden rounded-xl text-white">
              <Photo image={place('sitePreview')} width={800} />
              <div className="absolute inset-0 bg-gradient-to-t from-ink-deep/75 to-transparent" />
              <div className="absolute inset-x-3 bottom-3 flex items-end justify-between gap-2">
                <div>
                  <div className="font-serif text-lg leading-tight">Amina & Tom</div>
                  <div className="text-[10px] text-white/80">12 December 2026 · Nairobi</div>
                </div>
                {on.has('Countdown') && (
                  <div className="flex gap-1 text-center">
                    {[['50', 'days'], ['06', 'hrs'], ['12', 'min']].map(([n, l]) => (
                      <span key={l} className="rounded-md bg-white/20 px-1.5 py-1 backdrop-blur"><span className="block text-xs font-semibold leading-none">{n}</span><span className="text-[8px] text-white/80">{l}</span></span>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}
          {!on.has('Welcome photo') && on.has('Countdown') && (
            <Tile key="countdown"><div className="text-[10px] uppercase tracking-[0.2em] text-accent">Countdown</div><div className="mt-1 text-sm font-semibold text-ink">50 days · 6 hours · 12 minutes</div></Tile>
          )}
          {on.has('Our story') && (
            <Tile key="story"><div className="text-[10px] uppercase tracking-[0.2em] text-accent">Our story</div><div className="mt-1 text-xs text-body">{PREVIEW['Our story'].text}</div></Tile>
          )}
          {on.has('Photo gallery') && (
            <motion.div key="gallery" layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid grid-cols-3 gap-1.5">
              {place('sitePreviewGallery').map((img) => <div key={img} className="relative h-14 overflow-hidden rounded-lg"><Photo image={img} width={300} /></div>)}
            </motion.div>
          )}
          {sections.length > 0 && (
            <motion.div key="grid" layout className="grid grid-cols-2 gap-2">
              <AnimatePresence initial={false} mode="popLayout">
                {sections.map((m) => {
                  const Icon = PREVIEW[m].icon;
                  return (
                    <Tile key={m}>
                      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-accent"><Icon className="h-3 w-3" aria-hidden="true" />{PREVIEW[m].page || m}</div>
                      <div className="mt-1 line-clamp-2 text-[11px] leading-snug text-body">{PREVIEW[m].text}</div>
                    </Tile>
                  );
                })}
              </AnimatePresence>
            </motion.div>
          )}
          {on.size === 0 && (
            <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid h-40 place-items-center rounded-xl border border-dashed border-line-strong text-center text-xs text-muted">
              Everything is off — guests would see an empty page.
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default function ModuleSwitcher() {
  const [on, setOn] = useState(() => new Set(STARTER));
  const flip = (m) => setOn((prev) => {
    const next = new Set(prev);
    if (next.has(m)) next.delete(m); else next.add(m);
    return next;
  });

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-8">
      <div>
        <div className="flex items-center justify-between gap-3">
          <div className="text-xs font-semibold text-body" aria-live="polite">{on.size} of {SITE_MODULES.length} switched on</div>
          <div className="flex gap-1.5 text-[11px] font-semibold">
            <button type="button" onClick={() => setOn(new Set(SITE_MODULES))} className="rounded-full bg-white/60 px-3 py-1 text-ink hover:bg-white">All on</button>
            <button type="button" onClick={() => setOn(new Set())} className="rounded-full bg-white/60 px-3 py-1 text-ink hover:bg-white">All off</button>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          {SITE_MODULES.map((m) => <Switch key={m} label={m} on={on.has(m)} onToggle={() => flip(m)} />)}
        </div>
      </div>
      <div className="min-h-[26rem]"><PreviewSite on={on} /></div>
    </div>
  );
}
