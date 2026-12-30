import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { CalendarDays, MapPin, Shirt, Gift, Mail } from 'lucide-react';
import { SegmentedControl, Button } from '@okjt/ui';
import { guestService } from '../services/api';
import { formatEventDate, otherEvents, toResponses } from '../utils/events';

/**
 * A guest's answer, event by event, for the events around the wedding day.
 * Controlled: `value` is { [eventId]: 'yes' | 'no' }.
 */
export function EventAnswerList({ events, value, onChange, code }) {
  const { t } = useTranslation();

  return (
    <ul className="space-y-3">
      {events.map((event) => {
        const answered = event.attendance?.rsvp_status;
        const current = value[event.id] ?? (answered === 'confirmed' ? 'yes' : answered === 'declined' ? 'no' : null);
        return (
          <li key={event.id} className="rounded-2xl border border-[#E8D4C8] bg-white/80 p-4 text-left">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-xl text-[#4A3F35]" style={{ fontFamily: "'Cormorant Garamond', serif" }}>{event.name}</h3>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-stone-600">
                  <CalendarDays className="h-4 w-4 shrink-0 text-[#A67B5B]" aria-hidden="true" />
                  {event.event_date ? formatEventDate(event.event_date) : t('rsvp.events.date_tbc')}
                  {event.event_time && ` · ${event.event_time}`}
                </p>
                {event.venue && (
                  <p className="mt-0.5 flex items-center gap-1.5 text-sm text-stone-600">
                    <MapPin className="h-4 w-4 shrink-0 text-[#A67B5B]" aria-hidden="true" /> {event.venue}
                  </p>
                )}
              </div>
              {code && event.has_design && (
                <Link to={`/invitation/${code}?event=${event.id}`} className="inline-flex shrink-0 items-center gap-1 text-xs text-[#8B6345] hover:underline">
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" /> {t('rsvp.events.view_invitation')}
                </Link>
              )}
            </div>
            {event.description && <p className="mt-2 text-sm text-stone-600">{event.description}</p>}
            {(event.dress_code || event.bring?.length > 0) && (
              <div className="mt-2 space-y-1 text-xs text-stone-500">
                {event.dress_code && <p className="flex items-center gap-1.5"><Shirt className="h-3.5 w-3.5" aria-hidden="true" /> {t('rsvp.events.dress_code')}: {event.dress_code}</p>}
                {event.bring?.length > 0 && <p className="flex items-center gap-1.5"><Gift className="h-3.5 w-3.5" aria-hidden="true" /> {t('rsvp.events.bring')}: {event.bring.join(', ')}</p>}
              </div>
            )}
            <SegmentedControl
              sliding
              className="mt-3"
              fullWidth
              aria-label={event.name}
              options={[
                { value: 'yes', label: t('rsvp.events.event_yes') },
                { value: 'no', label: t('rsvp.events.event_no') },
              ]}
              value={current}
              onChange={(choice) => onChange({ ...value, [event.id]: choice })}
            />
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Answer the other events on their own — for a guest who has already
 * answered for the wedding day, or who isn't invited to it.
 */
export default function GuestEventAnswers({ guest, onSaved, intro }) {
  const { t } = useTranslation();
  const events = otherEvents(guest);
  const [answers, setAnswers] = useState({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  if (!events.length) return null;

  const save = async () => {
    const responses = toResponses(answers);
    if (!responses.length) return;
    setSaving(true);
    setMessage(null);
    try {
      const res = await guestService.submitRSVP(guest.unique_code, { responses });
      setAnswers({});
      setMessage({ ok: true, text: t('rsvp.events.answers_saved') });
      onSaved?.(res.data?.invited_events);
    } catch (err) {
      setMessage({ ok: false, text: err.response?.data?.message || 'Something went wrong. Please try again.' });
    }
    setSaving(false);
  };

  return (
    <section className="space-y-4 text-left" aria-labelledby="other-events-title">
      <div>
        <h3 id="other-events-title" className="text-2xl text-[#A67B5B]" style={{ fontFamily: "'Great Vibes', cursive" }}>
          {t('rsvp.events.other_events_title')}
        </h3>
        <p className="text-sm text-stone-600">{intro || t('rsvp.events.other_events_intro')}</p>
      </div>
      <EventAnswerList events={events} value={answers} onChange={setAnswers} code={guest.unique_code} />
      {message && <p role="status" className={`text-sm ${message.ok ? 'text-green-700' : 'text-red-600'}`}>{message.text}</p>}
      <Button variant="secondary" fullWidth loading={saving} disabled={!toResponses(answers).length} onClick={save}>
        {t('rsvp.events.save_answers')}
      </Button>
    </section>
  );
}
