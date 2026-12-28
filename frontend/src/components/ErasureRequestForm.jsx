import { useState } from 'react';
import { Mail, Phone, Send, User } from 'lucide-react';
import { Button } from '@okjt/ui';
import { privacyService } from '../services/api';
import { formatDay } from '@okjt/ui/helpers';

const inputClass = 'w-full pl-12 pr-4 py-4 rounded-2xl border-2 border-stone-100 focus:border-[#A67B5B] focus:ring-0 transition-all outline-none bg-stone-50/30';

/**
 * On a wedding website: a guest asks the couple to delete their personal
 * details (plan §4.11). The couple has 14 days; if they don't act, Naoa
 * deletes the details automatically.
 */
export default function ErasureRequestForm({ hosts, days = 14 }) {
  const [form, setForm] = useState({ name: '', email: '', phone: '', details: '' });
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(null);
  const [error, setError] = useState(null);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (!form.email && !form.phone) {
      setError('Give the email address or phone number you used, so they can find your details.');
      return;
    }
    setSending(true);
    setError(null);
    try {
      const res = await privacyService.requestErasure({ name: form.name, email: form.email || null, phone: form.phone || null, details: form.details || null });
      setDone(res.data?.data?.due_at || null);
    } catch (err) {
      setError(err.response?.status === 429 ? 'You’ve sent a few requests already. Please try again later.' : 'Your request couldn’t be sent. Please try again later.');
    } finally {
      setSending(false);
    }
  };

  if (done !== null) {
    return (
      <div role="status" className="text-stone-700">
        Thank you. {hosts} have been told and have until {formatDay(done, { month: 'long' })} to delete your details. If they don’t, Naoa deletes them for you.
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <p className="text-stone-600 leading-relaxed">
        Ask {hosts} to delete your name, contact details, RSVP messages, travel details and anything else this website holds about you. They’ll do it within {days} days; if they don’t, Naoa does it automatically.
      </p>
      <div>
        <label htmlFor="erase-name" className="block text-stone-700 font-medium mb-2 ml-1">Your name</label>
        <div className="relative">
          <User className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400 w-5 h-5" aria-hidden="true" />
          <input id="erase-name" required type="text" className={inputClass} value={form.name} onChange={set('name')} />
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label htmlFor="erase-email" className="block text-stone-700 font-medium mb-2 ml-1">Email you used</label>
          <div className="relative">
            <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400 w-5 h-5" aria-hidden="true" />
            <input id="erase-email" type="email" placeholder="email@example.com" className={inputClass} value={form.email} onChange={set('email')} />
          </div>
        </div>
        <div>
          <label htmlFor="erase-phone" className="block text-stone-700 font-medium mb-2 ml-1">Or phone number</label>
          <div className="relative">
            <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400 w-5 h-5" aria-hidden="true" />
            <input id="erase-phone" type="tel" placeholder="0712 345 678" className={inputClass} value={form.phone} onChange={set('phone')} />
          </div>
        </div>
      </div>
      <div>
        <label htmlFor="erase-details" className="block text-stone-700 font-medium mb-2 ml-1">Anything they should know (optional)</label>
        <textarea id="erase-details" rows={3} className="w-full px-5 py-4 rounded-2xl border-2 border-stone-100 focus:border-[#A67B5B] focus:ring-0 transition-all outline-none bg-stone-50/30 resize-none" value={form.details} onChange={set('details')} />
      </div>
      {error && <p role="alert" className="text-red-500 text-sm text-center">{error}</p>}
      <Button type="submit" variant="secondary" size="lg" fullWidth icon={Send} loading={sending}>Ask to delete my details</Button>
    </form>
  );
}
