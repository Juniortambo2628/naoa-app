import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, ChevronLeft, ChevronRight, ListTodo } from 'lucide-react';
import { Button } from '@okjt/ui';
import { AdminPageHero, AdminSelect, EmptyState, QueryError } from '@okjt/dashboard';
import Page, { Block } from '../../components/admin/Page';
import { usePlanCalendar } from '../../hooks/useApiHooks';
import { CALENDAR_KINDS, monthGrid, toKey } from '../../config/calendar';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/**
 * The calendar: events, to-dos, payments due, contract deadlines and guest
 * check-ins on one month view with the chosen day's list, or what's coming up.
 * Filter by kind, or by the person a to-do is for; pick an event to jump to it.
 */
export default function AdminCalendar() {
  const { data, isLoading, isError, error, refetch } = usePlanCalendar();
  const today = toKey(new Date());
  const [month, setMonth] = useState(() => today.slice(0, 7));
  const [selected, setSelected] = useState(today);
  const [kinds, setKinds] = useState(() => Object.keys(CALENDAR_KINDS));
  const [person, setPerson] = useState('');
  const [view, setView] = useState('month');

  const people = useMemo(() => {
    const map = new Map();
    (data?.items || []).forEach((i) => i.person && map.set(i.person.id, i.person.name));
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [data]);
  const items = useMemo(() => (data?.items || []).filter((i) => kinds.includes(i.kind) && (!person || i.person?.id === Number(person))), [data, kinds, person]);
  const byDay = useMemo(() => items.reduce((acc, i) => ({ ...acc, [i.date]: [...(acc[i.date] || []), i] }), {}), [items]);

  if (isLoading) return <EmptyState loading />;
  if (isError && !data) return <div className="pt-8"><QueryError what="your calendar" error={error} onRetry={refetch} /></div>;

  const [y, m] = month.split('-').map(Number);
  const shift = (n) => {
    const d = new Date(y, m - 1 + n, 1);
    setMonth(toKey(d).slice(0, 7));
  };
  const jumpTo = (date) => { setView('month'); setMonth(date.slice(0, 7)); setSelected(date); };
  const toggleKind = (k) => setKinds((ks) => (ks.includes(k) ? ks.filter((x) => x !== k) : [...ks, k]));
  const label = new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const dayItems = byDay[selected] || [];
  const upcoming = items.filter((i) => i.date >= today && !i.done).slice(0, 8);

  return (
    <Page
      hero={(
        <AdminPageHero
          title="Calendar"
          description="Everything with a date, in one place."
          breadcrumb="Calendar"
        />
      )}
      card={{
        title: view === 'month' ? label : 'Coming Up',
        actions: view === 'month' && (
          <>
            <Button size="icon-sm" icon={ChevronLeft} aria-label="Previous month" onClick={() => shift(-1)} />
            <Button size="icon-sm" icon={ChevronRight} aria-label="Next month" onClick={() => shift(1)} />
          </>
        ),
      }}
      panel={{
        id: 'calendar', title: 'Calendar', icon: CalendarDays, activeId: view, onChange: setView,
        items: [
          { id: 'month', label: 'Month', icon: CalendarDays, description: 'Every day, with what’s on it' },
          { id: 'upcoming', label: 'Coming up', icon: ListTodo, description: 'The next things to do' },
        ],
      }}
    >
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Show">
          {Object.entries(CALENDAR_KINDS).map(([k, kind]) => (
            <button
              key={k}
              type="button"
              aria-pressed={kinds.includes(k)}
              onClick={() => toggleKind(k)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm ${kinds.includes(k) ? 'border-tone-400 text-ink' : 'border-tone-200 text-tone-500 line-through'}`}
            >
              <span className={`h-2 w-2 rounded-full ${kind.dot}`} aria-hidden="true" />{kind.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-3 @3xl:ml-auto">
          {people.length > 0 && (
            <div className="w-40">
              <AdminSelect label="For" value={person} onChange={(e) => setPerson(e.target.value)}>
                <option value="">Everyone</option>
                {people.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </AdminSelect>
            </div>
          )}
          {data.events.length > 0 && (
            <div className="w-40">
              <AdminSelect label="Go to event" value="" onChange={(e) => { const ev = data.items.find((i) => i.kind === 'event' && i.event_id === Number(e.target.value)); if (ev) jumpTo(ev.date); }}>
                <option value="">Choose…</option>
                {data.events.map((ev) => <option key={ev.id} value={ev.id}>{ev.name}</option>)}
              </AdminSelect>
            </div>
          )}
        </div>
      </div>

      {view === 'upcoming' ? (
        <DayList items={upcoming} empty="Nothing coming up." showDate onPick={jumpTo} />
      ) : (
        <div className="grid grid-cols-1 gap-6 @4xl:grid-cols-[1fr_18rem]">
          <div>
            <div className="grid grid-cols-7 gap-1 text-center text-xs text-tone-500">
              {WEEKDAYS.map((d) => <div key={d}>{d}</div>)}
            </div>
            <div className="mt-1 grid grid-cols-7 gap-1">
              {monthGrid(y, m).map((date) => {
                const inMonth = date.slice(0, 7) === month;
                const list = byDay[date] || [];
                return (
                  <button
                    key={date}
                    type="button"
                    onClick={() => setSelected(date)}
                    aria-label={`${new Date(`${date}T00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}: ${list.length} ${list.length === 1 ? 'item' : 'items'}`}
                    aria-pressed={selected === date}
                    className={`min-h-14 min-w-0 rounded-lg border p-1 text-left align-top sm:min-h-20 ${selected === date ? 'border-accent bg-accent/5' : inMonth ? 'border-tone-200' : 'border-transparent'}`}
                  >
                    <span className={`text-xs ${date === today ? 'rounded-full bg-accent px-1.5 text-[color:var(--color-on-accent,#ffffff)]' : inMonth ? 'text-tone-600' : 'text-tone-400'}`}>{Number(date.slice(8))}</span>
                    <span className="mt-1 hidden space-y-0.5 sm:block">
                      {list.slice(0, 2).map((i, n) => (
                        <span key={n} className={`block truncate rounded px-1 text-[11px] ${CALENDAR_KINDS[i.kind].chip} ${i.done ? 'line-through' : ''}`}>{i.title}</span>
                      ))}
                      {list.length > 2 && <span className="block text-[11px] text-tone-500">+{list.length - 2} more</span>}
                    </span>
                    <span className="mt-1 flex flex-wrap gap-0.5 sm:hidden">
                      {list.slice(0, 4).map((i, n) => <span key={n} className={`h-1.5 w-1.5 rounded-full ${CALENDAR_KINDS[i.kind].dot}`} />)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <Block title={new Date(`${selected}T00:00`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}>
            <DayList items={dayItems} empty="Nothing on this day." />
          </Block>
        </div>
      )}
    </Page>
  );
}

function DayList({ items, empty, showDate = false, onPick }) {
  if (!items.length) return <p className="text-sm text-tone-500">{empty}</p>;
  return (
    <ul className="divide-y divide-tone-100">
      {items.map((i, n) => (
        <li key={n} className="flex items-start gap-3 py-2">
          <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${CALENDAR_KINDS[i.kind].dot}`} aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className={`text-ink ${i.done ? 'line-through text-tone-500' : ''}`}>
              {showDate && <button type="button" className="mr-2 text-sm text-accent hover:underline" onClick={() => onPick(i.date)}>{new Date(`${i.date}T00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</button>}
              {i.time && <span className="mr-2 font-semibold tabular-nums">{i.time}</span>}
              <Link to={i.link} className="hover:underline">{i.title}</Link>
            </p>
            <p className="text-sm text-tone-500">{[CALENDAR_KINDS[i.kind].label, i.person?.name, i.detail].filter(Boolean).join(' · ')}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
