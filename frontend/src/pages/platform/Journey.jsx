import { SiteLayout, PhotoHero, ImageCard, FaqSection, Container, PillLink, SectionHeading, SectionNav, SECTION_OFFSET, JourneyGlance, JourneyChapter } from '@okjt/site';
import Pricing, { costAnswer, usePlans } from '../../components/marketing/Pricing';
import { featureGroup } from '../../config/marketing';
import { COUPLE_JOURNEY, PLANNER_JOURNEY } from '../../config/journeys';
import { usePlaces } from '../../hooks/useSitePhotos';

const OTHER = { couples: PLANNER_JOURNEY, planners: COUPLE_JOURNEY };
const TOOLKIT = {
  couples: ['guests', 'invitations', 'website', 'guest-experience'],
  planners: ['planners', 'collaboration', 'guests', 'day-of'],
};

/** A step-by-step journey through Naoa — for couples or for planners. */
export default function Journey({ journey }) {
  const place = usePlaces();
  const { billingEnabled } = usePlans();
  const other = OTHER[journey.id];

  return (
    <SiteLayout overlay>
      <PhotoHero
        tall
        image={place(`journey-${journey.id}`)}
        position={journey.photoPosition}
        eyebrow={journey.eyebrow}
        title={journey.title}
        text={journey.text}
        after={<JourneyGlance journey={journey} />}
      >
        <PillLink to={journey.cta.to} variant="light" size="lg">{journey.cta.label}</PillLink>
        <PillLink to="/features" variant="glass" size="lg" arrow>Every feature</PillLink>
      </PhotoHero>

      <SectionNav
        label="The journey"
        numbered
        sections={[
          ...journey.chapters.map((c) => ({ id: c.id, label: c.title })),
          { id: 'toolkit', label: 'Your toolkit' },
          { id: 'pricing', label: 'Pricing' },
          { id: 'faq', label: 'Questions' },
        ]}
      />
      <Container className="py-20">
        {journey.chapters.map((chapter, i) => <JourneyChapter key={chapter.id} chapter={chapter} index={i} />)}
      </Container>

      <section id="toolkit" className={`${SECTION_OFFSET} py-24`}>
        <Container>
          <SectionHeading eyebrow="Your toolkit" title="Everything in this journey, in depth" text="Each of these is a whole part of Naoa. Open one to see every tool inside it." />
          <div className="mt-14 grid grid-cols-1 gap-5 md:grid-cols-2">
            {TOOLKIT[journey.id].map((id, i) => {
              const group = featureGroup(id);
              return (
                <ImageCard
                  key={id}
                  to={`/features#${id}`}
                  image={place(`group-${id}`)}
                  tags={[group.eyebrow]}
                  title={group.title}
                  text={group.summary}
                  className={i === 0 || i === 3 ? 'min-h-[26rem]' : 'min-h-[22rem]'}
                />
              );
            })}
          </div>
          <ImageCard
            to={`/for-${other.id}`}
            image={place(`journey-${other.id}-card`)}
            tags={[other.eyebrow]}
            title={other.title}
            text={other.text}
            className="mt-5 min-h-[20rem]"
            titleClass="text-3xl sm:text-4xl"
          />
        </Container>
      </section>

      <Pricing />
      <FaqSection items={[...journey.faqs, { q: 'How much does it cost?', a: costAnswer(billingEnabled) }]} />
    </SiteLayout>
  );
}
