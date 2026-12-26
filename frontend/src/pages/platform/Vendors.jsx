import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, Loader2, Search } from 'lucide-react';
import { SiteLayout, Container, Eyebrow, PillLink } from '@okjt/site';
import { storefrontService } from '../../services/api';
import { CATEGORIES, COUNTIES, kes } from '../../config/storefronts';

/** One storefront in the directory: photo, name, place, starting price and what Naoa checked. */
export function StorefrontCard({ s, to }) {
  return (
    <Link to={to} className="group flex h-full flex-col overflow-hidden rounded-[1.75rem] border border-line bg-surface p-6 pt-0 transition-shadow hover:shadow-[0_24px_50px_-30px_color-mix(in_srgb,var(--okjt-shadow,var(--color-ink))_50%,transparent)]">
      <div className="relative -mx-6 mb-6 aspect-[16/9] bg-tint">
        {s.photo && <img src={s.photo} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />}
      </div>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="!font-display text-2xl !font-normal tracking-tight !text-ink">{s.name}</h3>
          <div className="mt-1 text-xs text-muted">{[s.town, s.county].filter(Boolean).join(', ')}</div>
        </div>
        <ArrowUpRight className="h-5 w-5 shrink-0 text-accent transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
      </div>
      <div className="mt-4 flex-1 text-sm leading-relaxed text-soft">
        {s.starting_price ? `From ${kes(s.starting_price)}` : 'Price on request'}
        {s.max_capacity ? ` · up to ${s.max_capacity} guests` : ''}
      </div>
      <div className="mt-5 flex flex-wrap gap-1.5">
        {s.categories.map((c) => <span key={c} className="rounded-full bg-tint px-2.5 py-1 text-[11px] text-soft">{CATEGORIES[c] || c}</span>)}
        {s.badges.slice(0, 2).map((b) => <span key={b.check} className="rounded-full bg-positive/15 px-2.5 py-1 text-[11px] text-positive-dark">{b.label}</span>)}
      </div>
    </Link>
  );
}

/** The directory of vendors and venues with storefronts on Naoa. */
export default function Vendors() {
  const [filters, setFilters] = useState({ category: '', county: '', q: '', guests: '', etims: false });
  const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== '' && v !== false).map(([k, v]) => [k, v === true ? 1 : v]));
  const { data, isLoading, isError } = useQuery({
    queryKey: ['storefronts', params],
    queryFn: () => storefrontService.getAll(params).then((res) => res.data),
    placeholderData: (previous) => previous,
  });
  const set = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const list = data?.data || [];
  const inputClass = 'rounded-full border border-line bg-surface px-4 py-2.5 text-sm text-ink';

  return (
    <SiteLayout>
      <Container className="pb-24 pt-10 lg:pt-16">
        <header className="max-w-3xl">
          <Eyebrow>Vendors and venues</Eyebrow>
          <h1 className="mt-3 !font-display text-5xl !font-light tracking-tight !text-ink sm:text-6xl">Find who you need</h1>
          <div className="mt-4 text-lg leading-relaxed text-soft">
            Venues, caterers, photographers and more, each with their prices, what’s included and their terms up front. Badges say exactly what Naoa checked, and when.
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <PillLink to="/sign-up?as=vendor" size="lg" arrow>List your business</PillLink>
          </div>
        </header>

        <form className="mt-10 flex flex-wrap items-center gap-3" onSubmit={(e) => e.preventDefault()} role="search" aria-label="Find vendors">
          <label className="relative">
            <span className="sr-only">Search</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden="true" />
            <input type="search" value={filters.q} onChange={set('q')} placeholder="Name or town" className={`${inputClass} pl-10`} />
          </label>
          <label>
            <span className="sr-only">Category</span>
            <select value={filters.category} onChange={set('category')} className={inputClass}>
              <option value="">Every category</option>
              {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label>
            <span className="sr-only">County</span>
            <select value={filters.county} onChange={set('county')} className={inputClass}>
              <option value="">Anywhere in Kenya</option>
              {COUNTIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label>
            <span className="sr-only">Guests</span>
            <input type="number" min="1" value={filters.guests} onChange={set('guests')} placeholder="Guests (venues)" className={`${inputClass} w-40`} />
          </label>
          <label className="flex items-center gap-2 text-sm text-soft">
            <input type="checkbox" checked={filters.etims} onChange={set('etims')} className="accent-accent" /> Issues eTIMS invoices
          </label>
        </form>

        {isLoading && <div className="mt-10 flex items-center gap-2 text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>}
        {isError && <div className="mt-10 text-muted">The directory couldn’t load. Try again in a moment.</div>}
        {data && list.length === 0 && <div className="mt-10 text-soft">No one matches yet. Try another category or county.</div>}
        <ul className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((s) => <li key={s.id}><StorefrontCard s={s} to={`/vendors/${s.slug}`} /></li>)}
        </ul>
        <div className="mt-12 text-xs text-muted">Naoa lists vendors and keeps a record of bookings. It isn’t a party to bookings and never holds payments: you pay vendors directly.</div>
      </Container>
    </SiteLayout>
  );
}
