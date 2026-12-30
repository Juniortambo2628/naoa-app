import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BellRing } from 'lucide-react';
import { Button, SegmentedControl } from '@okjt/ui';
import { guestService } from '../services/api';
import { formatDay } from '@okjt/ui/helpers';

/**
 * Under the RSVP form, for a guest who hasn't answered: one reminder, by
 * email or (where `ways` has it) on WhatsApp, to an address or number they
 * give here and only with their yes. `reminder` is the guest's
 * ({ open, ways, asked, via, on }); what they gave is never shown back,
 * because anyone with the invitation's code can open this page.
 */
export default function RsvpReminder({ code, reminder }) {
  const { t, i18n } = useTranslation();
  const [state, setState] = useState(reminder);
  const [open, setOpen] = useState(false);
  const [via, setVia] = useState(reminder?.ways?.[0] || 'email');
  const [contact, setContact] = useState('');
  const [agree, setAgree] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});

  if (!state?.open) return null;

  const day = state.on && formatDay(state.on, { month: 'long', locale: i18n.language === 'en' ? 'en-GB' : i18n.language });

  const byEmail = via === 'email';

  const save = async (data) => {
    setSaving(true);
    setErrors({});
    try {
      const res = await guestService.remindMe(code, data);
      setState(res.data);
      setContact('');
      setAgree(false);
      setOpen(false);
    } catch (err) {
      const fields = err.response?.data?.errors;
      setErrors(fields ? { contact: fields.contact?.[0], agree: fields.agree?.[0] } : { form: t('rsvp.reminder.failed') });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section aria-labelledby="rsvp-reminder-title" className="mt-8 border-t pt-6" style={{ borderColor: '#E8D4C8' }}>
      <h3 id="rsvp-reminder-title" className="input-label flex items-center gap-2">
        <BellRing className="h-5 w-5" style={{ color: '#A67B5B' }} aria-hidden="true" />
        {state.asked ? t('rsvp.reminder.on_title') : t('rsvp.reminder.title')}
      </h3>
      <p role={state.asked ? 'status' : undefined} className="text-sm text-stone-600">
        {state.asked ? t(state.via === 'whatsapp' ? 'rsvp.reminder.on_text_whatsapp' : 'rsvp.reminder.on_text', { date: day }) : t('rsvp.reminder.text', { date: day })}
      </p>

      {state.asked ? (
        <Button className="mt-4" loading={saving} onClick={() => save({})}>{t('rsvp.reminder.turn_off')}</Button>
      ) : !open ? (
        <Button className="mt-4" onClick={() => setOpen(true)}>{t('rsvp.reminder.open')}</Button>
      ) : (
        <form noValidate className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); save({ via, contact: contact.trim(), agree }); }}>
          {state.ways.length > 1 && (
            <SegmentedControl
              sliding
              fullWidth
              aria-label={t('rsvp.reminder.how')}
              value={via}
              onChange={(next) => { setVia(next); setContact(''); setErrors({}); }}
              options={state.ways.map((way) => ({ value: way, label: t(`rsvp.reminder.${way}`) }))}
            />
          )}
          <div>
            <label htmlFor="reminder-contact" className="input-label">{t(byEmail ? 'rsvp.reminder.address' : 'rsvp.reminder.number')}</label>
            <input
              id="reminder-contact"
              type={byEmail ? 'email' : 'tel'}
              autoComplete={byEmail ? 'email' : 'tel'}
              className="input-field"
              placeholder={byEmail ? 'you@example.com' : '0712 345 678'}
              value={contact}
              onChange={(e) => { setContact(e.target.value); setErrors({}); }}
              aria-invalid={Boolean(errors.contact)}
              aria-describedby={errors.contact ? 'reminder-contact-error' : 'reminder-contact-hint'}
            />
            {errors.contact
              ? <p id="reminder-contact-error" role="alert" className="mt-2 text-sm" style={{ color: '#DC2626' }}>{errors.contact}</p>
              : <p id="reminder-contact-hint" className="mt-2 text-sm text-stone-600">{t(byEmail ? 'rsvp.reminder.address_hint' : 'rsvp.reminder.number_hint')}</p>}
          </div>
          <label className="flex cursor-pointer items-start gap-3 text-sm text-stone-700">
            <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[#A67B5B]" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            <span>{t('rsvp.reminder.agree')}</span>
          </label>
          {(errors.agree || errors.form) && <p role="alert" className="text-sm" style={{ color: '#DC2626' }}>{errors.agree || errors.form}</p>}
          <Button type="submit" variant="secondary" loading={saving} disabled={!agree || !contact.trim()}>{t('rsvp.reminder.save')}</Button>
        </form>
      )}
    </section>
  );
}
