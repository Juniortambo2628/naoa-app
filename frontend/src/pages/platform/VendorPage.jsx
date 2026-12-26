import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { SiteLayout, Container, Eyebrow, PillLink, SectionNav, SECTION_OFFSET } from '@okjt/site';
import { storefrontService } from '../../services/api';
import { CATEGORIES, kes } from '../../config/storefronts';
import { storefrontSections } from '../../components/storefront/storefrontSections';

/** A vendor's or venue's public storefront: about, services, terms, spaces and photos. */
export default function VendorPage() {
  const { slug } = useParams();
  const { data: s, isLoading, isError } = useQuery({
    queryKey: ['storefront', slug],
    queryFn: () => storefrontService.get(slug).then((res) => res.data.data),
    retry: false,
  });
  const sections = s ? storefrontSections(s) : [];

  return (
    <SiteLayout>
      <Container className="pb-10 pt-10 lg:pt-16">
        <Link to="/vendors" className="inline-flex items-center gap-2 text-sm text-muted hover:text-ink">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All vendors and venues
        </Link>
        {isLoading && <div className="mt-10 flex items-center gap-2 text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>}
        {isError && <div className="mt-10 text-soft">This storefront isn’t on Naoa, or isn’t taking bookings right now.</div>}
        {s && (
          <>
            <header className="mt-6 max-w-3xl">
              <Eyebrow>{s.categories.map((c) => CATEGORIES[c] || c).join(' · ')}{s.county ? ` · ${s.county}` : ''}</Eyebrow>
              <h1 className="mt-3 !font-display text-5xl !font-light tracking-tight !text-ink sm:text-6xl">{s.name}</h1>
              <div className="mt-4 text-lg leading-relaxed text-soft">
                {s.starting_price ? `From ${kes(s.starting_price)}` : 'Price on request'}{s.max_capacity ? ` · up to ${s.max_capacity} guests` : ''}
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <PillLink to="/weddings" size="lg" arrow>Book from your wedding on Naoa</PillLink>
              </div>
            </header>
            {s.photos[0] && (
              <div className="relative mt-10 aspect-[4/3] overflow-hidden rounded-[2rem] sm:aspect-[21/9]">
                <img src={s.photos[0].url} alt={s.photos[0].caption || ''} className="absolute inset-0 h-full w-full object-cover" />
              </div>
            )}
          </>
        )}
      </Container>
      {s && (
        <>
          <SectionNav key={s.slug} label="Storefront" sections={sections.map(({ id, label }) => ({ id, label }))} />
          <Container className="pb-24 pt-12">
            <div className="max-w-3xl space-y-6">
              {sections.map((sec) => (
                <section key={sec.id} id={sec.id} className={`${SECTION_OFFSET} rounded-3xl bg-surface p-6`}>{sec.render()}</section>
              ))}
              <div className="text-xs text-muted">Naoa lists {s.name} and keeps a record of bookings made here. It isn’t a party to them and never handles payments.</div>
            </div>
          </Container>
        </>
      )}
    </SiteLayout>
  );
}
