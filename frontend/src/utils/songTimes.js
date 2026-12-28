// Weddings on Naoa are in Kenya: times read as they were there, wherever the guest looks from.
const KENYA = { timeZone: 'Africa/Nairobi' };

/** "9:40 pm". hourCycle, not hour12: older browsers make that "0:05 pm" just after noon. */
export const songTime = (iso) => new Date(iso).toLocaleTimeString('en-GB', { ...KENYA, hour: 'numeric', minute: '2-digit', hourCycle: 'h12' });

const songDay = (iso) => new Date(iso).toLocaleDateString('en-GB', { ...KENYA, weekday: 'long', day: 'numeric', month: 'long' });

/** Songs under the day they played, in the order given: [{ day: 'Saturday 2 January', songs }]. */
export function byDay(songs) {
  const days = [];
  for (const song of songs) {
    const day = songDay(song.played_at);
    if (days.at(-1)?.day !== day) days.push({ day, songs: [] });
    days.at(-1).songs.push(song);
  }
  return days;
}
