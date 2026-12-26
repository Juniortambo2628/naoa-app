/** Run-sheet slot kinds: programme slots are the guests' programme too; the rest are the team's. */
export const SLOT_KINDS = {
  programme: { label: 'Programme', hint: 'Guests see it on the website' },
  setup: { label: 'Set-up', hint: 'Team only' },
  breakdown: { label: 'Breakdown', hint: 'Team only' },
  behind_scenes: { label: 'Behind the scenes', hint: 'Team only' },
};

const when = (s) => (s.end_time ? `${s.start_time}–${s.end_time}` : s.start_time);

/**
 * An event's run-sheet as WhatsApp text. The team version has every slot
 * with who's on it and the vendor; the guests' version only the programme.
 */
export function runSheetText(event, slots, { team = true } = {}) {
  const shown = team ? slots : slots.filter((s) => s.kind === 'programme');
  const head = [`*${event.name}*`, [event.event_date && new Date(`${event.event_date}T00:00`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), event.venue].filter(Boolean).join(' · ')].filter(Boolean);
  const lines = shown.map((s) => {
    const extra = team ? [s.owner && `${s.owner.name} (${s.owner.label})`, s.vendor?.name, s.location].filter(Boolean) : [s.location].filter(Boolean);
    const kind = team && s.kind !== 'programme' ? ` [${SLOT_KINDS[s.kind]?.label}]` : '';
    return `${when(s)}  ${s.title}${kind}${extra.length ? ` — ${extra.join(', ')}` : ''}`;
  });
  return [...head, '', ...lines].join('\n');
}

export { when as slotTime };
