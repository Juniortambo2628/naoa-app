import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { Photo, Container, Eyebrow } from '@okjt/site';
import { TRADITIONS, TRADITIONS_BY_REGION } from '../../config/traditions';
import { usePlaces } from '../../hooks/useSitePhotos';
import { labelCase } from '@okjt/ui';

/** The Traditions megamenu: an intro card, then every community by region. */
export function TraditionsMegaMenu({ id, onNavigate }) {
  const place = usePlaces();
  return (
    <div id={id} className="absolute inset-x-0 top-full hidden pt-2 lg:block">
      <Container>
        <div className="grid grid-cols-12 gap-4 rounded-[2rem] border border-line bg-paper p-4 shadow-[0_40px_80px_-40px_color-mix(in_srgb,var(--okjt-shadow,var(--color-ink))_55%,transparent)]">
          <Link to="/traditions" onClick={onNavigate} className="group relative col-span-4 flex min-h-[18rem] flex-col justify-end overflow-hidden rounded-3xl p-6 text-white">
            <Photo image={place('traditionsMenu')} width={900} position="center 25%" />
            <div className="absolute inset-0 bg-gradient-to-t from-ink-deep/85 via-ink-deep/30 to-transparent" />
            <div className="relative">
              <div className="text-[11px] font-semibold text-white/75">{TRADITIONS.length} Communities</div>
              <div className="mt-2 font-display text-2xl font-light leading-tight">Kenya’s marriage traditions</div>
              <div className="mt-2 text-sm text-white/80">The five steps most share, and what the law asks.</div>
              <span className="mt-4 inline-flex items-center gap-1 text-[11px] font-bold">
                Start Here <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
            </div>
          </Link>
          <div className="col-span-8 grid grid-cols-4 gap-x-6 gap-y-6 p-4">
            {TRADITIONS_BY_REGION.map(([region, list]) => (
              <div key={region}>
                <Eyebrow>{region}</Eyebrow>
                <ul className="mt-2.5 space-y-1">
                  {list.map((t) => (
                    <li key={t.slug}>
                      <Link to={`/traditions/${t.slug}`} onClick={onNavigate} className="group block rounded-lg py-0.5 text-sm text-body hover:text-ink">
                        <span className="group-hover:underline">{t.name}</span>
                        {t.depth === 'brief' && <span className="ml-1.5 text-[10px] text-faint">brief</span>}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </Container>
    </div>
  );
}

/** The same list for the phone menu, folded away until asked for. */
export function TraditionsMobileList({ onNavigate }) {
  return (
    <details className="group rounded-2xl">
      <summary className="flex cursor-pointer list-none items-center justify-between rounded-2xl px-4 py-3 text-body hover:bg-tint">
        Traditions
        <span className="text-xs text-faint group-open:hidden">{TRADITIONS.length} communities</span>
      </summary>
      <div className="px-4 pb-3">
        <Link to="/traditions" onClick={onNavigate} className="block py-2 text-sm font-semibold text-ink">All traditions →</Link>
        {TRADITIONS_BY_REGION.map(([region, list]) => (
          <div key={region} className="mt-2">
            <div className="text-[11px] font-semibold text-accent">{labelCase(region)}</div>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {list.map((t) => (
                <Link key={t.slug} to={`/traditions/${t.slug}`} onClick={onNavigate} className="rounded-full bg-tint px-2.5 py-1 text-xs text-body">{t.name}</Link>
              ))}
            </div>
          </div>
        ))}
      </div>
    </details>
  );
}
