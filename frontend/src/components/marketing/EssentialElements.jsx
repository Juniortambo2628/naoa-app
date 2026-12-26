import { Scale, ExternalLink } from 'lucide-react';

/**
 * What makes a community's customary marriage valid, as Kenyan courts have
 * applied it — each element with the judgment it comes from — set apart
 * from the ceremonies, which matter but aren't legally required.
 */
export default function EssentialElements({ tradition }) {
  const elements = tradition.essentialElements ?? [];
  if (!elements.length) return null;

  return (
    <section aria-labelledby="essential-title" className="rounded-3xl border border-accent-soft bg-paper-warm p-6">
      <div className="flex items-center gap-2">
        <Scale className="h-5 w-5 text-accent" aria-hidden="true" />
        <h2 id="essential-title" className="!font-display text-2xl !font-normal tracking-tight !text-ink">What makes it a marriage</h2>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-soft">
        What Kenyan courts have required for a valid {tradition.name} customary marriage. The other steps are ceremony — they matter to families, but the law doesn’t require them.
      </p>
      <ol className="mt-4 space-y-3">
        {elements.map((element, i) => (
          <li key={element.text} className="flex gap-3 text-sm text-ink">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-fill text-[11px] font-semibold text-on-ink">{i + 1}</span>
            <span>
              {element.text}
              <span className="mt-0.5 block text-xs text-muted">
                {element.url ? (
                  <a href={element.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline">
                    {element.citation} <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                ) : element.citation}
              </span>
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-xs text-muted">Not legal advice: courts decide each case on its evidence. Registering the marriage within three months is also required (below).</p>
    </section>
  );
}

/** "Required for a valid marriage", on a step the courts treat as essential. */
export function EssentialBadge({ className = '' }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full bg-fill px-2.5 py-0.5 text-[11px] font-medium text-on-ink ${className}`}>
      <Scale className="h-3 w-3" aria-hidden="true" /> Required for a valid marriage
    </span>
  );
}
