import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { Calendar, MapPin, CheckCircle2, Mail, Shirt, Gift } from 'lucide-react';
import { eventService, guestService } from '../services/api';
import { usePublicSettings, useContent } from '../hooks/useApiHooks';
import InvitationCanvas from '../components/admin/InvitationCanvas';
import { SegmentedControl, Loader, Button } from '@okjt/ui';
import { normalizePages } from '../utils/invitationPages';
import { getWeddingInfo } from '../utils/weddingInfo';
import { formatEventDate, rememberGuestCode } from '../utils/events';

const HOSTED_AT = {
  bride_home: 'At the bride’s family home',
  groom_home: 'At the groom’s family home',
};

/** An .ics file for one event (all-day when it has no time). */
function downloadIcs(event, title) {
  const date = (event.event_date || '').replaceAll('-', '');
  const time = event.event_time ? event.event_time.replace(':', '') : null;
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Naoa//Wedding//EN', 'BEGIN:VEVENT',
    `SUMMARY:${title}`,
    `LOCATION:${event.venue || ''}`,
    `DESCRIPTION:${(event.description || '').replace(/\n/g, ' ')}`,
    time ? `DTSTART:${date}T${time}00` : `DTSTART;VALUE=DATE:${date}`,
    'END:VEVENT', 'END:VCALENDAR',
  ];
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' }));
  link.download = `${event.name.replace(/\W+/g, '-').toLowerCase()}.ics`;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

/**
 * A guest's invitation to one of the events around the wedding day: the
 * event's own card, its details, and the guest's answer for it. The wedding
 * day itself is the main invitation page (`fallback`).
 */
export default function EventInvitation({ code, eventId, fallback }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: settings } = usePublicSettings();
  const { data: content } = useContent();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const queryKey = ['event-invitation', code, eventId];
  const { data, isLoading, isError } = useQuery({
    queryKey,
    queryFn: async () => {
      const invitation = (await eventService.getInvitation(code, eventId)).data;
      rememberGuestCode(code);
      return invitation;
    },
    retry: false,
  });

  if (isLoading) return <Loader />;
  if (data?.event?.is_main) return fallback;
  if (isError || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50 p-6 text-center">
        <div className="bg-white p-8 rounded-3xl shadow-xl max-w-md w-full border border-stone-100">
          <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-6"><Mail className="w-8 h-8" /></div>
          <h1 className="text-2xl font-bold text-stone-800 mb-2">Invitation Not Found</h1>
          <p className="text-stone-500 mb-8">We couldn’t find this invitation. Please check your link and try again.</p>
          <Button variant="secondary" size="lg" fullWidth onClick={() => navigate(`/invitation/${code}`)}>See your invitation</Button>
        </div>
      </div>
    );
  }

  const { guest, event } = data;
  const info = getWeddingInfo(settings, content);
  let design = null;
  try {
    design = data.design ? JSON.parse(data.design) : null;
  } catch {
    design = null;
  }
  const pages = design ? normalizePages(design) : [];
  const cardSettings = { wedding_date: event.event_date, couple_names: info.couple_names, venue_name: event.venue || '', venue_address: '' };
  const status = event.attendance?.rsvp_status ?? 'pending';
  const where = event.venue || HOSTED_AT[event.hosted_at];

  const answer = async (choice) => {
    setSaving(true);
    setError(null);
    try {
      await guestService.submitRSVP(code, { responses: [{ event_id: event.id, attending: choice === 'yes' }] });
      await queryClient.invalidateQueries({ queryKey });
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong. Please try again.');
    }
    setSaving(false);
  };

  return (
    <div className="min-h-screen bg-palette-cream-soft">
      <div className="relative max-w-screen-xl mx-auto px-4 py-12 md:py-20 flex flex-col items-center gap-12 lg:flex-row lg:items-start lg:justify-center">
        {pages.length > 0 && (
          <motion.div initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} className="w-full max-w-[625px] flex flex-col items-center gap-6">
            {pages.map((pageDesign, idx) => (
              <div
                key={pageDesign.id || idx}
                className="w-full relative shadow-2xl rounded-lg overflow-hidden border border-stone-200"
                style={{ aspectRatio: pageDesign.orientation === 'landscape' ? '625/500' : '500/625', backgroundColor: pageDesign.backgroundColor || '#ffffff' }}
              >
                <InvitationCanvas design={pageDesign} mode="view" guest={guest} weddingSettings={cardSettings} />
              </div>
            ))}
          </motion.div>
        )}

        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-lg space-y-8">
          <div className="text-center lg:text-left space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-palette-forest/10 text-palette-forest rounded-full text-xs font-bold uppercase tracking-wider">
              <CheckCircle2 className="w-3.5 h-3.5" /> {event.name}
            </div>
            <h1 className="text-4xl md:text-5xl font-serif text-stone-800! leading-tight">
              Hi {guest.name}, <br /><span className="text-palette-cinnamon">You’re invited</span>
            </h1>
            {event.description && <p className="text-lg text-stone-500 leading-relaxed">{event.description}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white p-6 rounded-2xl border border-palette-light-brown/40 shadow-sm">
              <Calendar className="w-5 h-5 text-palette-forest mb-3" aria-hidden="true" />
              <h2 className="font-bold text-palette-forest! mb-1 italic">When</h2>
              <p className="text-sm text-stone-500">
                {event.event_date ? formatEventDate(event.event_date) : t('rsvp.events.date_tbc')}
                {event.event_time && ` · ${event.event_time}`}
              </p>
            </div>
            <div className="bg-white p-6 rounded-2xl border border-palette-light-brown/40 shadow-sm">
              <MapPin className="w-5 h-5 text-palette-forest mb-3" aria-hidden="true" />
              <h2 className="font-bold text-palette-forest! mb-1 italic">Where</h2>
              <p className="text-sm text-stone-500">{where || 'To be confirmed'}</p>
            </div>
          </div>

          {(event.dress_code || event.bring?.length > 0) && (
            <div className="bg-white p-6 rounded-2xl border border-palette-light-brown/40 shadow-sm space-y-2 text-sm text-stone-600">
              {event.dress_code && <p className="flex gap-2"><Shirt className="w-4 h-4 mt-0.5 text-palette-forest" aria-hidden="true" /><span><strong>{t('rsvp.events.dress_code')}:</strong> {event.dress_code}</span></p>}
              {event.bring?.length > 0 && <p className="flex gap-2"><Gift className="w-4 h-4 mt-0.5 text-palette-forest" aria-hidden="true" /><span><strong>{t('rsvp.events.bring')}:</strong> {event.bring.join(', ')}</span></p>}
            </div>
          )}

          <div className="space-y-3">
            <p className={`text-sm font-medium ${status === 'confirmed' ? 'text-green-700' : status === 'declined' ? 'text-red-700' : 'text-stone-500'}`}>
              {t(`rsvp.events.status_${status}`)}
            </p>
            <SegmentedControl
              fullWidth
              className="gap-3"
              aria-label={event.name}
              options={[
                { value: 'yes', label: t('rsvp.events.event_yes'), disabled: saving },
                { value: 'no', label: t('rsvp.events.event_no'), disabled: saving },
              ]}
              value={status === 'confirmed' ? 'yes' : status === 'declined' ? 'no' : null}
              onChange={answer}
            />
            {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            {event.event_date && (
              <Button size="lg" icon={Calendar} className="flex-1" onClick={() => downloadIcs(event, `${event.name} — ${info.couple_names}`)}>
                Add to Calendar
              </Button>
            )}
            <Button size="lg" className="flex-1" onClick={() => navigate(`/rsvp/${guest.unique_code}`)}>
              All your invitations
            </Button>
          </div>

          <p className="pt-6 border-t border-stone-200/60 text-stone-400 text-sm italic text-center lg:text-left">
            With love, <br /><span className="font-serif text-palette-cinnamon not-italic">{info.couple_names}</span>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
