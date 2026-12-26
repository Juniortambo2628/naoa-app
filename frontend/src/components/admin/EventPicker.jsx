import { CalendarDays } from 'lucide-react';
import { useSchedule } from '../../hooks/useApiHooks';

/**
 * Pick which event a screen works on: the wedding day (the main event) or
 * one of the ceremonies around it. `value` is an event id; null means the
 * wedding day. Renders nothing while the wedding has only the one event.
 */
export default function EventPicker({ value, onChange, label = 'Event', className = '' }) {
  const { data: events = [] } = useSchedule();
  if (events.length < 2) return null;

  const main = events.find((e) => e.is_main);
  const current = value ?? main?.id ?? '';

  return (
    <label className={`inline-flex items-center gap-2 text-sm text-tone-600 ${className}`}>
      <CalendarDays className="h-4 w-4 text-accent" aria-hidden="true" />
      <span className="sr-only sm:not-sr-only">{label}</span>
      <select
        aria-label={label}
        className="rounded-full border border-tone-200 bg-surface px-3 py-1.5 text-sm text-tone-800 focus:outline-none focus:ring-2 focus:ring-accent/40"
        value={current}
        onChange={(e) => {
          const id = Number(e.target.value);
          onChange(main && id === main.id ? null : id);
        }}
      >
        {events.map((event) => (
          <option key={event.id} value={event.id}>
            {event.name}{event.is_main ? ' (wedding day)' : ''}
          </option>
        ))}
      </select>
    </label>
  );
}
