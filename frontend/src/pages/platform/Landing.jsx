import { Link } from 'react-router-dom';
import { ArrowUpRight, Briefcase, Heart } from 'lucide-react';
import { SiteLayout, PhotoHero, HeroOrnament, ImageCard, MediaFrame, FeatureExplorer, ShowcaseCarousel, SectionNav, SECTION_OFFSET, FaqSection, Container, Eyebrow, PillLink, SectionHeading, useRolling, RollingWord } from '@okjt/site';
import GuestPreview from '../../components/marketing/GuestPreview';
import ModuleSwitcher from '../../components/marketing/ModuleSwitcher';
import Pricing, { costAnswer, usePlans } from '../../components/marketing/Pricing';
import TraditionFinder from '../../components/marketing/TraditionFinder';
import PlanDemo from '../../components/marketing/PlanDemo';
import { CEREMONY_COUNT, FEATURE_GROUPS } from '../../config/marketing';
import { ADMIN_MODULES } from '../../utils/adminModules';
import { KENYAN_LANGUAGES } from '../../config/languages';
import { TRADITIONS } from '../../config/traditions';
import { WEDDING_PHRASES } from '../../config/weddingPhrases';
import { PhraseCaption } from '../../components/marketing/PhraseCaption';
import { usePlaces } from '../../hooks/useSitePhotos';
import { FAQS } from '../../config/faqs';
import { labelCase } from '@okjt/ui';

/** Short clips of Naoa in use, for the "See it in motion" carousel. */
const CLIPS = [
  { media: 'setupClip', tags: ['Getting started', '1 minute'], title: 'Your wedding, started in a minute', text: 'Your names, the date, the venue and your own web address — and you’re in.' },
  { media: 'guestsClip', tags: ['Guests'], title: 'Find anyone, even among hundreds', text: 'Search a name, or show only one family, or only those who haven’t replied.' },
  { media: 'designerClip', tags: ['Invitations'], title: 'Design the card yourself', text: 'Your names, photos and colours — then a personal copy for every guest.' },
  { media: 'seatingClip', tags: ['Seating'], title: 'Everyone seated in an evening', text: 'Pick a guest, choose a table, watch the plan fill up.' },
  { media: 'rsvpClip', tags: ['Guests’ view', 'Phone'], title: 'Replies in seconds, on any phone', text: 'Each guest answers through their own link — who’s coming with them, what they eat, and a note for you.' },
  { media: 'siteClip', tags: ['Website'], title: 'A website that tells your story', text: 'How you met, the programme, gifts and answers to every guest’s questions — private until you share it.' },
];

/** The journey Naoa walks with a couple, each step pointing at where it helps. */
const STORY = [
  { title: 'The families meet', text: 'Before the first visit, read how each community does it — who goes, what to bring, what each step means — and let Naoa plan the ceremonies.', to: '/traditions', link: 'Marriage traditions' },
  { title: 'Every ceremony, its own guests', text: 'The ruracio or ayie, the church or civil wedding, the reception — each with its own guest list and replies, drawn from one list both families build.', to: '/features#guests', link: 'Guests & replies' },
  { title: 'Everyone invited', text: 'A card you design, with each guest’s name on, sent on WhatsApp or email — in the languages your families read.', to: '/features#invitations', link: 'Invitations' },
  { title: 'The day itself', text: 'Seats for everyone, the programme on every phone, and ushers welcoming guests at the gate in seconds.', to: '/features#day-of', link: 'On the day' },
  { title: 'After the dance', text: 'Guests’ photos in one gallery, their wishes in your guestbook, and thank-you notes for every gift.', to: '/features#guest-experience', link: 'For your guests' },
];

/** The bar of sections under the hero. */
const SECTIONS = [
  { id: 'plan', label: 'Tradition to plan' },
  { id: 'story', label: 'The journey' },
  { id: 'features', label: 'Inside Naoa' },
  { id: 'in-motion', label: 'In motion' },
  { id: 'guests', label: 'What guests see' },
  { id: 'modules', label: 'Your website' },
  { id: 'two-ways', label: 'Couples & planners' },
  { id: 'together', label: 'Plan together' },
  { id: 'pricing', label: 'Pricing' },
  { id: 'faq', label: 'Questions' },
];

const FACTS = [
  [String(TRADITIONS.length), 'communities’ marriage customs, explained'],
  [String(CEREMONY_COUNT), 'traditional ceremonies Naoa can plan for you'],
  [String(KENYAN_LANGUAGES.length), 'Kenyan languages your guests can read'],
  [String(ADMIN_MODULES.length), 'helpers in one place, from guests to gifts'],
];

/** "About Naoa" panel overlapping the hero, after the Flowform-style bento. */
function HeroPanel() {
  const place = usePlaces();
  return (
    <div className="grid grid-cols-1 gap-4 rounded-[2rem] bg-surface/80 p-4 shadow-[0_40px_90px_-40px_color-mix(in_srgb,var(--okjt-shadow,var(--color-ink))_60%,transparent)] backdrop-blur-xl sm:p-5 lg:grid-cols-4">
      <div className="flex flex-col justify-between rounded-3xl bg-gradient-to-br from-surface to-tint p-6 sm:p-8 lg:col-span-2">
        <Eyebrow>About Naoa</Eyebrow>
        <h2 className="mt-6 !font-display text-4xl !font-light leading-[1.02] tracking-tight !text-ink sm:text-5xl">
          Two families,<br />one celebration.
        </h2>
        <div className="mt-6 max-w-md text-sm leading-relaxed text-soft">
          “Naoa” is Kiswahili for “I’m getting married”. From the first visit between your families to the last dance, Naoa keeps the guests, the invitations, the customs and the day itself in one calm place — for couples, their families, and the planners who help them.
        </div>
      </div>
      {[
        { to: '/for-couples', icon: Heart, title: 'For couples', text: 'Plan it together, with both families helping along the way.' },
        { to: '/for-planners', icon: Briefcase, title: 'For planners', text: 'Every couple you serve under one sign-in, with your team beside you.' },
      ].map(({ to, icon, title, text }) => {
        const Icon = icon;
        return (
          <Link key={to} to={to} className="group flex min-h-[14rem] flex-col justify-between rounded-3xl border border-line bg-surface p-6 transition-shadow hover:shadow-[0_20px_50px_-30px_color-mix(in_srgb,var(--okjt-shadow,var(--color-ink))_50%,transparent)]">
            <div className="flex items-start justify-between">
              <h3 className="!font-display text-2xl !font-normal leading-tight !text-ink">{title}</h3>
              <ArrowUpRight className="h-5 w-5 text-accent transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
            </div>
            <div>
              <Icon className="h-5 w-5 text-accent-soft" aria-hidden="true" />
              <div className="mt-3 text-sm leading-relaxed text-soft">{text}</div>
            </div>
          </Link>
        );
      })}
      <ImageCard image={place('homeGuests')} title="Both families’ guests, in one list" text="Who’s invited, who’s coming, and who still needs a call." to="/features#guests" className="min-h-[18rem] lg:col-span-3" />
      <ImageCard image={place('homeInvitations')} title="Invitations they’ll keep" text="Designed by you, with each guest’s name on." to="/features#invitations" className="min-h-[18rem]" />
    </div>
  );
}

/** Naoa's front page. */
export default function Landing() {
  const place = usePlaces();
  const { billingEnabled } = usePlans();
  const rolling = useRolling(WEDDING_PHRASES);
  return (
    <SiteLayout overlay>
      <PhotoHero
        tall
        image={place('homeHero')}
        phoneImage={place('homeHeroPhone')}
        position="center 30%"
        eyebrow={billingEnabled ? 'Your wedding, together' : 'Free trial · no card needed'}
        title={(
          <>
            <span className="sr-only">Naoa — I’m getting married. Plan it together, beautifully.</span>
            <RollingWord item={rolling.item} className="text-[clamp(2.5rem,10vw,6.25rem)] text-line" {...rolling.hold} />
            <span aria-hidden="true" className="block"><HeroOrnament className="mr-4 hidden sm:inline-block" />plan it together,</span>
            <span aria-hidden="true" className="block">beautifully <HeroOrnament kind="hatch" className="hidden sm:inline-block" /></span>
          </>
        )}
        text={(
          <>
            <PhraseCaption item={rolling.item} paused={rolling.paused} onToggle={rolling.still ? undefined : rolling.toggle} />
            <div className="mt-6">Look up your community’s marriage customs, and Naoa turns them into a plan — every ceremony with its date, its guests and its invitation, through to the day you say “I do”.</div>
          </>
        )}
        feature={<TraditionFinder />}
        after={<HeroPanel />}
      >
        <PillLink to="/sign-up" variant="light" size="lg">Create your wedding</PillLink>
        <PillLink to="/features" variant="glass" size="lg" arrow>See everything inside</PillLink>
      </PhotoHero>

      <section className="py-24">
        <Container>
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-3xl bg-line lg:grid-cols-4">
            {FACTS.map(([value, label]) => (
              <div key={label} className="bg-tint p-6 sm:p-8">
                <dd className="font-display text-5xl font-extralight tracking-tight text-ink sm:text-6xl">{value}</dd>
                <dt className="mt-2 text-sm text-soft">{label}</dt>
              </div>
            ))}
          </dl>
        </Container>
      </section>

      <SectionNav label="On this page" sections={SECTIONS} />

      <section id="plan" className={`${SECTION_OFFSET} pt-24`}>
        <Container>
          <SectionHeading
            eyebrow="From tradition to plan"
            title="Your customs, planned in a minute"
            text="Choose your community, tick the ceremonies you’ll hold, and Naoa sets up each one — date, guests, host and invitation. Try it here."
          />
          <div className="stay-light mt-14"><PlanDemo /></div>
          <div className="mt-6 flex flex-col items-center justify-center gap-3 text-center text-sm text-soft sm:flex-row">
            <span>Suggestions from published sources and families’ notes — always confirm with your elders.</span>
            <Link to="/traditions" className="inline-flex items-center gap-1 text-[11px] font-bold text-accent-strong hover:text-ink">
              Browse All {TRADITIONS.length} Communities <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </Container>
      </section>

      <section id="story" className={`${SECTION_OFFSET} pt-24`}>
        <Container>
          <SectionHeading
            eyebrow="Naoa — “I’m getting married”"
            title="More than a wedding. A journey for two families."
            text="In Kenya, “I’m getting married” is only the beginning: introductions, negotiations, ceremonies and a celebration that brings everyone home. Naoa walks with you through every step."
          />
          <ol className="mt-14 grid grid-cols-1 gap-4 md:grid-cols-5">
            {STORY.map((step, i) => (
              <li key={step.title} className="flex flex-col rounded-3xl bg-surface p-6">
                <div className="font-display text-4xl font-extralight text-accent">{String(i + 1).padStart(2, '0')}</div>
                <h3 className="mt-3 !font-sans text-base !font-semibold !text-ink">{step.title}</h3>
                <div className="mt-2 flex-1 text-sm leading-relaxed text-soft">{step.text}</div>
                <Link to={step.to} className="mt-4 inline-flex items-center gap-1 text-[11px] font-bold text-accent-strong hover:text-ink">
                  {labelCase(step.link)} <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <section id="features" className={`${SECTION_OFFSET} py-24`}>
        <Container>
          <SectionHeading eyebrow="Inside Naoa" title="Everything your wedding needs" text="Pick one to see what it does for you — then read every detail." />
          <div className="mt-14"><FeatureExplorer groups={FEATURE_GROUPS} /></div>
        </Container>
      </section>

      <section id="in-motion" className={`${SECTION_OFFSET} py-24`}>
        <Container>
          <ShowcaseCarousel
            eyebrow="See it in motion"
            title="No more notebooks and spreadsheets"
            text="Short clips recorded in Naoa itself — the same screens you’ll use from the first day."
            items={CLIPS}
          />
        </Container>
      </section>

      <section id="guests" className={`${SECTION_OFFSET} overflow-hidden py-24`}>
        <Container>
          <SectionHeading eyebrow="What your guests see" title="Everything a guest needs, in their pocket" text="No app, no account. Each guest gets their own link — try one below, just as a guest would." />
          <div className="mt-14"><GuestPreview /></div>
        </Container>
      </section>

      <section id="modules" className={`${SECTION_OFFSET} py-24`}>
        <Container>
          <div className="stay-light overflow-hidden rounded-[2rem] bg-line-strong p-6 sm:p-10 lg:p-14">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-end">
              <h2 className="!font-display text-5xl !font-light leading-[1.02] tracking-tight !text-ink sm:text-6xl">Switch on only what you need</h2>
              <div>
                <div className="max-w-md text-body">Your website is made of parts — your story, the countdown, photos, the gift list and more. Flip the switches and watch it change; guests only see what you turn on.</div>
                <PillLink to="/features#website" className="mt-6" arrow>The wedding website</PillLink>
              </div>
            </div>
            <div className="mt-10"><ModuleSwitcher /></div>
          </div>
        </Container>
      </section>

      <section id="two-ways" className={`${SECTION_OFFSET} py-24`}>
        <Container>
          <SectionHeading eyebrow="Two ways in" title="For the couple — and for the planner beside them" />
          <div className="mt-14 grid grid-cols-1 gap-5 lg:grid-cols-2">
            <ImageCard to="/for-couples" image={place('journey-couples-card')} tags={['For couples', 'Step by step']} title="From the first visit to “I do”" text="Follow Amina and Tom from the first family visit to their wedding day — what they did, and how Naoa helped." className="min-h-[34rem]" titleClass="text-3xl sm:text-5xl" />
            <ImageCard to="/for-planners" image={place('journey-planners-card')} tags={['For planners', 'Step by step']} title="Run every wedding from one place" text="Your business, your team and every couple you serve — from the first meeting to the last dance." className="min-h-[34rem]" titleClass="text-3xl sm:text-5xl" />
          </div>
          <ImageCard
            to="/traditions"
            image={place('homeTraditions')}
            position="center 25%"
            tags={['Traditions', `${TRADITIONS.length} communities`]}
            title="Know the traditions before the families meet"
            text="From kumenya mũciĩ to ayie, koito and ntheo — the customary steps for each Kenyan community, in plain points, ready to plan."
            className="mt-5 min-h-[26rem]"
            titleClass="text-3xl sm:text-5xl"
          />
        </Container>
      </section>

      <section id="together" className={`${SECTION_OFFSET} py-24`}>
        <Container className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <SectionHeading eyebrow="Plan together" title="The whole committee can help. Nothing gets lost." text="Bring in family and friends with the right say, see who’s working on what, and undo any mistake with one click." align="left" />
            <PillLink to="/features#collaboration" variant="outline" className="mt-8" arrow>Planning together, safely</PillLink>
          </div>
          <div className="lg:col-span-7"><MediaFrame media="dashboard" /></div>
        </Container>
      </section>

      <Pricing />
      <FaqSection items={[...FAQS, { q: 'How much does it cost?', a: costAnswer(billingEnabled) }]} />
    </SiteLayout>
  );
}
