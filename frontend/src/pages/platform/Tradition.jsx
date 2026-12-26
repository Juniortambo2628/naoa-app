import { useState } from 'react';
import { Link, Navigate, NavLink, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, CheckCircle2, Lightbulb, MessagesSquare } from 'lucide-react';
import { SiteLayout, Container, Eyebrow, PillLink, SectionNav, SECTION_OFFSET, Photo } from '@okjt/site';
import { TRADITIONS, traditionBySlug } from '../../config/traditions';
import { languageByCode } from '../../config/languages';
import LegalNote from '../../components/marketing/LegalNote';
import { usePlaces } from '../../hooks/useSitePhotos';
import { useContributions } from '../../hooks/useContributions';
import CommunityNotes from '../../components/marketing/CommunityNotes';
import EssentialElements, { EssentialBadge } from '../../components/marketing/EssentialElements';
import UnconfirmedBadge from '../../components/marketing/UnconfirmedBadge';
import { lineText, isUnconfirmed } from '../../utils/traditionText';
import { photoCaption } from '../../config/traditionsExport';

/** One community's marriage traditions, step by step. */
export default function Tradition() {
  const place = usePlaces();
  const { slug } = useParams();
  const t = traditionBySlug(slug);
  // Which step's community notes are showing (null: all).
  const [noteStage, setNoteStage] = useState(null);
  const { data: notes } = useContributions(t?.slug);
  if (!t) return <Navigate to="/traditions" replace />;
  const notesByStage = notes?.by_stage ?? {};
  const showNotesFor = (key) => {
    setNoteStage(key);
    document.getElementById('community')?.scrollIntoView({ behavior: 'smooth' });
  };
  const language = languageByCode(t.language);
  const sections = [
    ...(t.essentialElements?.length ? [{ id: 'essential', label: 'What makes it a marriage' }] : []),
    ...t.stages.map((stage, i) => ({ id: `step-${i + 1}`, label: stage.name })),
    ...(t.goodToKnow.length > 0 ? [{ id: 'good-to-know', label: 'Good to know' }] : []),
    { id: 'sources', label: 'Sources' },
    { id: 'community', label: 'Community notes' },
  ];

  return (
    <SiteLayout>
      <Container className="pb-10 pt-10 lg:pt-16">
        <Link to="/traditions" className="inline-flex items-center gap-2 text-sm text-muted hover:text-ink">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All communities
        </Link>
        <header className="mt-6 max-w-3xl">
          <Eyebrow>{t.region} · {t.people}</Eyebrow>
          <h1 className="mt-3 !font-display text-5xl !font-light tracking-tight !text-ink sm:text-6xl">{t.name} marriage traditions</h1>
          <div className="mt-4 text-lg leading-relaxed text-soft">{t.summary}</div>
        </header>
        <div className="relative mt-10 aspect-[4/3] overflow-hidden rounded-[2rem] sm:aspect-[21/9]">
          <Photo key={t.slug} image={place(`tradition-${t.slug}`)} width={1800} alt={photoCaption(t.name)} eager />
        </div>
      </Container>

      <SectionNav key={t.slug} label="Steps" numbered sections={sections} />

      <Container className="pb-16 pt-12">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="lg:col-span-8">
            {t.depth === 'brief' && (
              <div className="mb-6 rounded-2xl bg-amber-50 px-5 py-4 text-sm text-amber-800">
                We have only a little on this community from reliable sources so far — treat these as starting points to discuss with your elders.
              </div>
            )}
            {t.essentialElements?.length > 0 && (
              <div id="essential" className={`${SECTION_OFFSET} mb-8`}>
                <EssentialElements tradition={t} />
              </div>
            )}
            <ol className="relative space-y-4 border-l border-line-strong pl-8">
              {t.stages.map((stage, i) => (
                <li key={stage.name} id={`step-${i + 1}`} className={`${SECTION_OFFSET} relative`}>
                  <span className="absolute -left-[3.05rem] top-5 grid h-9 w-9 place-items-center rounded-full bg-fill text-xs font-semibold text-on-ink">{i + 1}</span>
                  <article className="rounded-3xl bg-surface p-6">
                    {(stage.essential || isUnconfirmed(stage)) && (
                      <div className="mb-2 flex flex-wrap gap-2">
                        {stage.essential && <EssentialBadge />}
                        {isUnconfirmed(stage) && <UnconfirmedBadge />}
                      </div>
                    )}
                    <h2 className="!font-display text-2xl !font-normal tracking-tight !text-ink">{stage.name}</h2>
                    <div className="mt-1 text-sm font-medium text-accent">{stage.meaning}</div>
                    <ul className="mt-4 space-y-2 text-sm leading-relaxed text-body">
                      {stage.points.map((point) => (
                        <li key={lineText(point)} className="flex gap-3">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent-soft" aria-hidden="true" />
                          <span>{lineText(point)}{isUnconfirmed(point) && <UnconfirmedBadge compact className="ml-2 align-middle" />}</span>
                        </li>
                      ))}
                    </ul>
                    {notesByStage[stage.key] > 0 && (
                      <button type="button" onClick={() => showNotesFor(stage.key)} className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-accent-strong hover:underline">
                        <MessagesSquare className="h-3.5 w-3.5" aria-hidden="true" />
                        {notesByStage[stage.key]} {notesByStage[stage.key] === 1 ? 'note' : 'notes'} from the community
                      </button>
                    )}
                  </article>
                </li>
              ))}
            </ol>

            {t.goodToKnow.length > 0 && (
              <div id="good-to-know" className={`${SECTION_OFFSET} mt-8 flex gap-4 rounded-3xl bg-panel p-6 text-white`}>
                <Lightbulb className="h-5 w-5 shrink-0 text-accent-soft" aria-hidden="true" />
                <div>
                  <div className="text-[11px] font-semibold text-accent-soft">Good to Know</div>
                  <ul className="mt-3 space-y-2 text-sm leading-relaxed text-white/85">
                    {t.goodToKnow.map((tip) => (
                      <li key={lineText(tip)}>{lineText(tip)}{isUnconfirmed(tip) && <UnconfirmedBadge compact className="ml-2 align-middle" />}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            <LegalNote className="mt-6" />

            <div id="sources" className={`${SECTION_OFFSET} mt-6 rounded-3xl border border-line p-6 text-sm text-soft`}>
              <div className="flex items-center gap-2 font-semibold text-ink"><BookOpen className="h-4 w-4 text-accent" aria-hidden="true" /> Sources</div>
              <ul className="mt-3 space-y-1.5">
                {t.sources.map((src) => (
                  <li key={src.url}><a href={src.url} target="_blank" rel="noopener noreferrer" className="text-accent-strong underline">{src.label}</a></li>
                ))}
              </ul>
              <div className="mt-3">Customs vary between clans, sub-groups and families, and change over time. Summarised in our own words; confirm the details with your elders.</div>
            </div>

            <div id="community" className={`${SECTION_OFFSET} mt-12`}>
              <CommunityNotes tradition={t} stage={noteStage} onStageChange={setNoteStage} />
            </div>
          </div>

          <aside className="space-y-6 lg:col-span-4">
            <div className="rounded-3xl bg-tint p-6 lg:sticky lg:top-40">
              <Eyebrow>Plan it with Naoa</Eyebrow>
              <div className="mt-3 text-sm leading-relaxed text-body">
                Put each step in your programme, invite both families to the right ones, and keep track of who is bringing what.
                {language && <> Offer your wedding site in {language.native}{language.native !== language.name ? ` (${language.name})` : ''} too.</>}
              </div>
              <PillLink to={`/plan/${t.slug}`} size="sm" className="mt-5">Start planning</PillLink>
            </div>
            <nav aria-label="Other communities" className="rounded-3xl bg-surface p-6">
              <Eyebrow>Other communities</Eyebrow>
              <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
                {TRADITIONS.map((other) => (
                  <li key={other.slug}>
                    <NavLink to={`/traditions/${other.slug}`} className={({ isActive }) => (isActive ? 'font-semibold text-ink' : 'text-muted hover:text-ink')}>
                      {other.name}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </nav>
          </aside>
        </div>
      </Container>
    </SiteLayout>
  );
}
