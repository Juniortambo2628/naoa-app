import { useState } from 'react';
import { Check } from 'lucide-react';
import { AdminPageLayout, AdminSectionCard } from '@okjt/dashboard';
import { SegmentedControl, labelCase } from '@okjt/ui';

/**
 * A dashboard page (Kevin, 23 December 2026: Mkreativity's arrangement): the
 * title with its figures in one row, then one card that fits the screen, with
 * the page's sections or lists in the panel beside it (chips on a phone).
 * What someone can do is on the floating bar: the page's actions, or those of
 * the row that is picked.
 *
 * Takes the kit's AdminPageLayout props. The content goes in the one card,
 * named after the panel's chosen item, or the page.
 *
 * A card with more than fits has `tabs` ([{ id, label, content }]): one part
 * shows at a time, chosen in the card's header (Kevin, 30 December 2026). A
 * section takes `tabs` in place of `render` too. Long lists scroll instead.
 *
 * @param {string} title         - the page's name, for a card without a panel to name it
 * @param {object} [panel]       - the kit's, and `namesOnly`: a row is one line, so more of them fit; the
 *                                 chosen one's description goes under the card's title
 * @param {ReactNode} [figures]  - AdminSummaryCards with charts, above the card; the panel keeps its full height beside both
 * @param {object|false} [card]  - { title, description, actions, footer, tabs, flush (no padding,
 *                                 for a list), bodyClassName }; false leaves the content without a card
 */
export default function Page({ title, card = {}, panel, selection, sections, figures, children, ...rest }) {
  const [tabOf, setTabOf] = useState({}); // which tab each card is on
  const tabbed = (id, name, tabs) => {
    const tab = tabs.find((t) => t.id === tabOf[id]) || tabs[0];
    return {
      actions: tabs.length > 1 && (
        <SegmentedControl
          sliding
          size="sm"
          aria-label={name}
          options={tabs.map((t) => ({ value: t.id, label: labelCase(t.label) }))}
          value={tab.id}
          onChange={(next) => setTabOf((now) => ({ ...now, [id]: next }))}
        />
      ),
      content: tab.content,
    };
  };
  const chosen = panel?.items?.find((item) => item.id === panel.activeId);
  // A picked row with nothing to do leaves the page's own actions on the bar.
  const picked = selection?.actions.some((a) => !a.hidden) ? selection : null;
  const name = card.title || labelCase(chosen?.label || title || '');
  const parts = card.tabs?.length ? tabbed(panel?.activeId || 'card', name, card.tabs) : null;
  const shown = sections?.map(({ tabs, ...section }) => (tabs ? { ...section, ...tabbed(section.id, section.title || section.label, tabs) } : section));
  return (
    <AdminPageLayout panel={panel?.namesOnly ? { ...panel, items: panel.items.map(({ description: _, ...item }) => ({ ...item, nameOnly: true })) } : panel} selection={picked} sections={shown} {...rest} fill={!sections && card !== false}>
      {figures && !sections && <div className="fit:shrink-0">{figures}</div>}
      {sections || card === false ? children : (
        <AdminSectionCard
          key={parts ? panel?.activeId : undefined}
          title={name}
          description={card.description ?? (panel?.namesOnly && !figures ? chosen?.description : undefined)}
          actions={parts?.actions || card.actions}
          footer={card.footer}
          flush={card.flush}
          bodyClassName={card.bodyClassName}
        >
          {parts?.content}
          {children}
        </AdminSectionCard>
      )}
    </AdminPageLayout>
  );
}

/** A part of the card, under its own heading; a thin line parts it from the one before. */
export function Block({ title, actions, className = '', children }) {
  return (
    <section className={`min-w-0 [&+&]:mt-6 [&+&]:border-t [&+&]:border-tone-200 [&+&]:pt-6 ${className}`}>
      {(title || actions) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {title && <h3 className="text-base font-semibold text-ink">{title}</h3>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

/** One thing in a grid inside the card (a gift, a table): an outline, no fill. */
export function Tile({ picked = false, className = '', children, ...props }) {
  return (
    <div className={`min-w-0 rounded-xl border p-4 transition-colors ${picked ? 'border-accent bg-accent/5' : 'border-tone-200'} ${className}`} {...props}>
      {children}
    </div>
  );
}

/**
 * A row you can pick; its actions then show on the floating bar (Page's
 * `selection`, from useRowSelection or usePicks). The whole row picks it with
 * a mouse, its name is the button for the keyboard, and links and buttons
 * inside it still work.
 *
 * @param {ReactNode} title     - the row's name
 * @param {boolean} [picked]
 * @param {Function} [onPick]   - without it the row can't be picked
 * @param {ReactNode} [leading] - before the name (a time, a photo, a tick)
 * @param {ReactNode} [trailing] - at the end (a badge)
 */
export function PickRow({ as = 'li', title, picked = false, onPick, leading, trailing, className = '', children }) {
  const Tag = as;
  return (
    <Tag
      data-picked={picked || undefined}
      onClick={onPick ? (e) => { if (!e.target.closest('a, button, input, select, textarea, label')) onPick(); } : undefined}
      className={`-mx-2 flex items-start gap-3 rounded-lg px-2 py-3 transition-colors ${onPick ? 'cursor-pointer' : ''} ${picked ? 'bg-accent/10' : onPick ? 'hover:bg-contrast/[0.03]' : ''} ${className}`}
    >
      {leading}
      <div className="min-w-0 flex-1">
        {onPick
          ? <button type="button" aria-pressed={picked} onClick={onPick} className="max-w-full rounded text-left font-semibold text-ink [overflow-wrap:anywhere]">{title}</button>
          : <div className="font-semibold text-ink [overflow-wrap:anywhere]">{title}</div>}
        {children}
      </div>
      {trailing && <div className="flex shrink-0 items-center gap-2">{trailing}</div>}
    </Tag>
  );
}

/** The tick on something you can pick several of. The row or tile around it does the picking. */
export function PickMark({ picked, className = '' }) {
  return (
    <span aria-hidden="true" className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border transition-colors ${picked ? 'border-accent bg-accent text-[color:var(--color-on-accent,#ffffff)]' : 'border-tone-300 bg-solid'} ${className}`}>
      {picked && <Check className="h-3.5 w-3.5" />}
    </span>
  );
}

/**
 * Rows you can pick several of (usePicks), as a list or a grid.
 *
 * @param {(row) => object} describe - PickRow's props for a row ({ title, children, … })
 */
export function PickList({ rows, picks, grid = false, describe }) {
  const props = (row) => ({
    picked: picks.has(row.id),
    onPick: () => picks.toggle(row.id),
    leading: <PickMark picked={picks.has(row.id)} className="mt-0.5" />,
    ...describe(row),
  });
  if (!grid) {
    return <ul className="divide-y divide-tone-100">{rows.map((row) => <PickRow key={row.id} {...props(row)} />)}</ul>;
  }
  return (
    <ul className="grid grid-cols-1 gap-3 @xl:grid-cols-2 @4xl:grid-cols-3">
      {rows.map((row) => (
        <li key={row.id} className={`rounded-xl border px-2 ${picks.has(row.id) ? 'border-accent' : 'border-tone-200'}`}>
          <PickRow as="div" {...props(row)} className="mx-0 h-full" />
        </li>
      ))}
    </ul>
  );
}

/** Something to look at first, in one line at the top of the card. */
export function Notice({ icon: Icon, tone = 'text-accent', title, children, action }) {
  return (
    <div className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-tone-200 px-4 py-3">
      {Icon && <Icon className={`h-5 w-5 shrink-0 ${tone}`} aria-hidden="true" />}
      <div className="min-w-0 flex-1 basis-52 text-sm text-body">
        <span className="font-semibold text-ink">{title}</span>{children && <> {children}</>}
      </div>
      {action}
    </div>
  );
}
