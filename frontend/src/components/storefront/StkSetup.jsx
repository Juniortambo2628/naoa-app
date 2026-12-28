import { useState } from 'react';
import { Smartphone } from 'lucide-react';
import { myStorefrontService } from '../../services/api';
import { formatDay } from '@okjt/ui/helpers';

const STATUS = {
  none: 'Not set up',
  requested: 'Waiting for Naoa to switch it on',
  live: 'On: couples can pay you by M-Pesa prompt',
  revoked: 'Switched off by Naoa',
};

/**
 * Payment Level 1 (plan §4.5, gated; shown only while it is switched on):
 * a vendor lets couples pay them by M-Pesa prompt into their OWN paybill or
 * till. They give the shortcode and its passkey, approve Naoa's app on
 * Safaricom's Daraja portal, and Naoa staff switch it on.
 */
export default function StkSetup({ stk, onChange }) {
  const [form, setForm] = useState({ shortcode: stk.shortcode || '', type: stk.type || 'paybill', passkey: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await myStorefrontService.setStkShortcode(form);
      onChange(res.data.data);
      setForm((f) => ({ ...f, passkey: '' }));
    } catch (err) {
      const errors = err.response?.data?.errors;
      setError(errors ? Object.values(errors)[0][0] : (err.response?.data?.message || 'Couldn’t save. Try again.'));
    }
    setSaving(false);
  };

  return (
    <section className="mt-8 rounded-3xl border border-line bg-white p-6">
      <div className="flex items-center gap-2 text-lg font-semibold"><Smartphone className="h-5 w-5 text-accent" /> M-Pesa prompts</div>
      <div className="mt-1 text-sm text-muted">{STATUS[stk.status] || stk.status}{stk.live_at ? ` since ${formatDay(stk.live_at, { month: 'long' })}` : ''}</div>
      <div className="mt-3 text-sm text-body">
        Couples can send an M-Pesa prompt from Naoa that pays your own paybill or till directly. Naoa never receives or holds the money; it only sees M-Pesa’s confirmation and adds the payment to the couple’s budget.
      </div>
      <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-body">
        <li>Enter your paybill or till number and its M-Pesa Express passkey below.</li>
        <li>On Safaricom’s Daraja portal, your Business Administrator approves Naoa’s app for that number.</li>
        <li>Naoa checks it and switches prompts on.</li>
      </ol>
      <form onSubmit={submit} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="block text-sm">Paybill or till number
          <input inputMode="numeric" value={form.shortcode} onChange={(e) => setForm({ ...form, shortcode: e.target.value })} required className="mt-1 w-full rounded-xl border border-line px-3 py-2" />
        </label>
        <label className="block text-sm">Type
          <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="mt-1 w-full rounded-xl border border-line px-3 py-2">
            <option value="paybill">Paybill</option>
            <option value="till">Till (Buy Goods)</option>
          </select>
        </label>
        <label className="block text-sm">Passkey
          <input type="password" autoComplete="off" value={form.passkey} onChange={(e) => setForm({ ...form, passkey: e.target.value })} required placeholder={stk.has_passkey ? 'Saved; enter again to change' : ''} className="mt-1 w-full rounded-xl border border-line px-3 py-2" />
        </label>
        {error && <div role="alert" className="text-sm text-red-600 sm:col-span-3">{error}</div>}
        <div className="sm:col-span-3">
          <button type="submit" disabled={saving} className="rounded-full bg-body px-4 py-2 text-sm font-semibold text-white hover:bg-ink disabled:opacity-50">
            {saving ? 'Saving…' : stk.status === 'none' ? 'Ask Naoa to switch on prompts' : 'Save and ask again'}
          </button>
        </div>
      </form>
    </section>
  );
}
