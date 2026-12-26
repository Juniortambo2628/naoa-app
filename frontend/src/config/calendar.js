/** What the calendar shows, with each kind's colour (dot in the grid, chip in a day cell). */
export const CALENDAR_KINDS = {
  event: { label: 'Events', dot: 'bg-ink', chip: 'bg-ink text-paper' },
  payment: { label: 'Payments', dot: 'bg-amber-500', chip: 'bg-amber-100 text-amber-900' },
  deadline: { label: 'Deadlines', dot: 'bg-red-500', chip: 'bg-red-50 text-red-800' },
  task: { label: 'To-dos', dot: 'bg-accent', chip: 'bg-accent/10 text-ink' },
  stay: { label: 'Check-ins', dot: 'bg-emerald-600', chip: 'bg-emerald-50 text-emerald-900' },
};

/** "2026-12-05" for a Date, in local time. */
export const toKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** The days shown for a month: whole weeks, Monday first, including the days around it. */
export function monthGrid(year, month) {
  const first = new Date(year, month - 1, 1);
  const start = new Date(first);
  start.setDate(1 - ((first.getDay() + 6) % 7));
  const last = new Date(year, month, 0);
  const days = [];
  for (let d = new Date(start); d <= last || days.length % 7 !== 0; d.setDate(d.getDate() + 1)) {
    days.push(toKey(d));
  }
  return days;
}
