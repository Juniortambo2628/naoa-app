import { createElement } from 'react';
import { CheckCircle2 } from 'lucide-react';
import {
  CATEGORIES, EXTRA_UNITS, LAYOUTS, MEAL_PLAN_CODES, SETTINGS, houseRuleLines, kes, priceText, termsLines,
} from '../../config/storefronts';

const dl = (rows) => (
  <dl className="grid grid-cols-1 gap-x-4 gap-y-2 text-sm sm:grid-cols-[11rem_1fr]">
    {rows.map(([label, value]) => (
      <div key={label} className="contents">
        <dt className="text-muted">{label}</dt>
        <dd className="text-body">{value}</dd>
      </div>
    ))}
  </dl>
);

/**
 * A storefront's content as named sections, shared by the public storefront
 * page (one after another) and the couple's vendor dialog in the dashboard
 * (as tabs, plan §5.1): about, services and prices, terms, the venue's spaces
 * and rules, and photos. Each has a heading at the level the caller gives.
 */
export function storefrontSections(s, { heading = 'h2' } = {}) {
  // The public site styles bare headings and paragraphs; `!` keeps these as written (as Tradition.jsx does).
  const sub = `h${Number(heading.slice(1)) + 1}`;
  const title = (text) => createElement(heading, { className: '!font-sans !text-lg !font-semibold !text-ink' }, text);
  const subtitle = (text, className = '') => createElement(sub, { className: `!font-sans !text-base !font-semibold !text-ink ${className}` }, text);
  const sections = [
    {
      id: 'about',
      label: 'About',
      render: () => (
        <div className="space-y-4">
          {title('About')}
          <div className="whitespace-pre-line text-sm leading-relaxed text-body">{s.description}</div>
          {dl([
            ['Business', `${s.legal_name || s.name}${s.legal_name && s.trading_name && s.legal_name !== s.trading_name ? ` (trading as ${s.trading_name})` : ''}`],
            ['Where', [s.town, s.county].filter(Boolean).join(', ')],
            ['Phone', s.phone], ['Email', s.email], ['Website', s.website],
            ['Complaints', s.complaints_channel],
          ].filter(([, v]) => v))}
          {s.badges?.length > 0 && (
            <div>
              <div className="text-xs font-semibold text-accent">What Naoa Checked</div>
              <ul className="mt-2 space-y-1 text-sm text-body">
                {s.badges.map((b) => <li key={b.check} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-positive" aria-hidden="true" />{b.label}</li>)}
              </ul>
            </div>
          )}
        </div>
      ),
    },
    {
      id: 'services',
      label: 'Services and prices',
      render: () => (
        <div className="space-y-4">
          {title('Services and prices')}
          {s.services.map((x) => (
            <article key={x.id} className="rounded-2xl border border-line p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                {subtitle(x.name)}
                <span className="text-sm font-medium text-ink">{priceText(x)}</span>
              </div>
              <div className="text-xs text-muted">{CATEGORIES[x.category] || x.category}</div>
              {x.description && <div className="mt-2 text-sm text-body">{x.description}</div>}
              <ul className="mt-3 space-y-1 text-sm text-body">
                {(x.inclusions || []).map((inc) => <li key={inc} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent-soft" aria-hidden="true" />{inc}</li>)}
              </ul>
              {x.packages?.length > 0 && <div className="mt-3 text-sm text-body"><span className="text-muted">Packages: </span>{x.packages.map((p) => `${p.name} ${kes(p.price)}`).join(' · ')}</div>}
              {x.extras?.length > 0 && <div className="mt-1 text-sm text-body"><span className="text-muted">Extras: </span>{x.extras.map((e) => `${e.label} ${kes(e.price)}${e.unit !== 'flat' ? ` ${EXTRA_UNITS[e.unit]}` : ''}`).join(' · ')}</div>}
            </article>
          ))}
        </div>
      ),
    },
    {
      id: 'terms',
      label: 'Terms',
      render: () => (
        <div className="space-y-4">
          {title(`Terms${s.terms ? ` (version ${s.terms.version})` : ''}`)}
          {s.terms ? dl(termsLines(s.terms)) : <div className="text-sm text-muted">No terms yet.</div>}
        </div>
      ),
    },
  ];
  if (s.is_venue) {
    sections.push({
      id: 'venue',
      label: 'Spaces and rules',
      render: () => (
        <div className="space-y-4">
          {title('Spaces and rules')}
          {s.spaces.map((sp) => (
            <article key={sp.id} className="rounded-2xl border border-line p-4 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                {subtitle(sp.name)}
                <span className="font-medium text-ink">{sp.fee !== null ? kes(sp.fee) : ''}</span>
              </div>
              <div className="text-xs text-muted">{SETTINGS[sp.setting]}{sp.area_sqm ? ` · ${sp.area_sqm} m²` : ''}</div>
              <div className="mt-2 text-body">{Object.entries(sp.capacity || {}).map(([k, v]) => `${LAYOUTS[k] || k} ${v}`).join(' · ')}</div>
              {sp.mandatory_extras?.length > 0 && <div className="mt-1 text-body"><span className="text-muted">Compulsory: </span>{sp.mandatory_extras.map((e) => `${e.label} ${kes(e.price)}`).join(' · ')}</div>}
              {sp.optional_extras?.length > 0 && <div className="mt-1 text-body"><span className="text-muted">Optional: </span>{sp.optional_extras.map((e) => `${e.label} ${kes(e.price)}`).join(' · ')}</div>}
              <div className="mt-2 flex flex-wrap gap-3">
                {sp.floor_plan_url && <a href={sp.floor_plan_url} target="_blank" rel="noreferrer" className="text-accent-strong hover:underline">Floor plan</a>}
                {sp.embed_url && <a href={sp.embed_url} target="_blank" rel="noreferrer" className="text-accent-strong hover:underline">Virtual tour</a>}
              </div>
            </article>
          ))}
          {s.room_types?.length > 0 && (
            <>
              {subtitle('Rooms')}
              <ul className="space-y-1 text-sm text-body">
                {s.room_types.map((r) => <li key={r.id}>{r.name} ({r.count}): {Object.entries(r.rates || {}).map(([k, v]) => `${MEAL_PLAN_CODES[k] || k} ${kes(v)}`).join(' · ')} a night</li>)}
              </ul>
            </>
          )}
          {subtitle('House rules')}
          <ul className="list-disc space-y-1 pl-5 text-sm text-body">{houseRuleLines(s.terms?.house_rules).map((l) => <li key={l}>{l}</li>)}</ul>
        </div>
      ),
    });
  }
  sections.push({
    id: 'photos',
    label: 'Photos',
    render: () => (
      <div className="space-y-4">
        {title('Photos')}
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {s.photos.map((p) => <li key={p.id}><img src={p.url} alt={p.caption || `${s.name}: their work`} loading="lazy" className="aspect-[4/3] w-full rounded-xl object-cover" /></li>)}
        </ul>
      </div>
    ),
  });
  return sections;
}
