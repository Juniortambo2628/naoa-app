export const MEAL_PLANS = { RO: 'Room only', BB: 'Bed and breakfast', HB: 'Half board', FB: 'Full board' };
export const PAYERS = { couple: 'The couple', guest: 'The guest', family: 'Family' };

const day = (d) => new Date(`${d}T00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

/** A property's room list as WhatsApp text, one line per room. */
export function roomListText(property, rooms) {
  const lines = rooms.map((r) => [
    `${r.room !== '—' ? `${r.room}: ` : ''}${r.guests.join(', ')}`,
    [r.room_type, r.meal_plan, `${day(r.check_in)}–${day(r.check_out)} (${r.nights} ${r.nights === 1 ? 'night' : 'nights'})`, `paid by ${PAYERS[r.payer]?.toLowerCase() || r.payer}`].filter(Boolean).join(' · '),
  ].join(' — '));
  return [`*Room list: ${property}*`, ...lines].join('\n');
}
