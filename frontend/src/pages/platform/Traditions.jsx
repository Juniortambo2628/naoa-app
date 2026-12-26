import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { SiteLayout, PhotoHero, Container, PillLink, SectionHeading, SectionNav, SECTION_OFFSET, Photo } from '@okjt/site';
import LegalNote from '../../components/marketing/LegalNote';
import { COMMON_PATTERN, TRADITIONS, TRADITIONS_BY_REGION } from '../../config/traditions';
import { usePlaces } from '../../hooks/useSitePhotos';
import SuggestedCommunities from '../../components/marketing/SuggestedCommunities';
import { labelCase } from '@okjt/ui';

const regionId = (region) => `region-${region.toLowerCase().replace(/[^a-z]+/g, '-')}`;

/** Kenya's marriage traditions: what most share, then each community. */
export default function Traditions() {
  const place = usePlaces();
  const sections = [
    { id: 'common', label: 'Five steps' },
    ...TRADITIONS_BY_REGION.map(([region]) => ({ id: regionId(region), label: region })),
    { id: 'community', label: 'Not covered yet' },
  ];

  return (
    <SiteLayout overlay>
      <PhotoHero
        image={place('traditionsHero')}
        position="center 25%"
        eyebrow="Traditions"
        title="Kenya’s marriage traditions"
        text={`From the first visit between families to the rite that completes the union — the steps for ${TRADITIONS.length} communities, in plain points. Customs differ between clans and families, so always confirm with your own elders.`}
      >
        <PillLink to="#communities" variant="light" size="lg">Find your community</PillLink>
        <PillLink to="/for-couples" variant="glass" size="lg" arrow>Plan it with Naoa</PillLink>
      </PhotoHero>

      <SectionNav label="Traditions" sections={sections} />

      <section id="common" className={`${SECTION_OFFSET} py-24`}>
        <Container>
          <SectionHeading eyebrow="The shape most share" title="Five steps, many names" text="Every community does it differently, but most customary marriages in Kenya follow a similar path." />
          <ol className="mt-14 grid grid-cols-1 gap-4 md:grid-cols-5">
            {COMMON_PATTERN.map((step, i) => (
              <li key={step.title} className="relative rounded-3xl bg-surface p-6">
                <div className="font-display text-4xl font-extralight text-accent">{String(i + 1).padStart(2, '0')}</div>
                <h3 className="mt-3 !font-sans text-base !font-semibold !text-ink">{step.title}</h3>
                <div className="mt-2 text-sm leading-relaxed text-soft">{step.text}</div>
              </li>
            ))}
          </ol>
          <LegalNote className="mt-6" />
        </Container>
      </section>

      <section id="communities" className="pb-24">
        <Container>
          <SectionHeading eyebrow="Communities" title="Find your community" align="left" />
          {TRADITIONS_BY_REGION.map(([region, list]) => (
            <div key={region} id={regionId(region)} className={`${SECTION_OFFSET} mt-12`}>
              <h3 className="!font-sans text-[11px] !font-semibold !text-accent">{labelCase(region)}</h3>
              <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {list.map((t) => (
                  <li key={t.slug}>
                    <Link to={`/traditions/${t.slug}`} className="group flex h-full flex-col overflow-hidden rounded-[1.75rem] border border-line bg-surface p-6 pt-0 transition-shadow hover:shadow-[0_24px_50px_-30px_color-mix(in_srgb,var(--okjt-shadow,var(--color-ink))_50%,transparent)]">
                      <div className="relative -mx-6 mb-6 aspect-[16/9]">
                        <Photo image={place(`tradition-${t.slug}`)[0]} width={900} alt="" />
                      </div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h4 className="!font-display text-2xl !font-normal tracking-tight !text-ink">{t.name}</h4>
                          <div className="mt-1 text-xs text-muted">{t.people}</div>
                        </div>
                        <ArrowUpRight className="h-5 w-5 shrink-0 text-accent transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
                      </div>
                      <div className="mt-4 flex-1 text-sm leading-relaxed text-soft">{t.summary}</div>
                      <div className="mt-5 flex flex-wrap gap-1.5">
                        {t.stages.slice(0, 4).map((s) => (
                          <span key={s.name} className="rounded-full bg-tint px-2.5 py-1 text-[11px] text-soft">{s.name}</span>
                        ))}
                        {t.depth === 'brief' && <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] text-amber-800">Brief so far</span>}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="mt-12 text-sm text-soft">
            Know these customs differently? Each community’s page has notes from families — add yours there.
          </div>
        </Container>
      </section>

      <section id="community" className={`${SECTION_OFFSET} bg-tint py-20`}>
        <Container>
          <SuggestedCommunities />
        </Container>
      </section>
    </SiteLayout>
  );
}
