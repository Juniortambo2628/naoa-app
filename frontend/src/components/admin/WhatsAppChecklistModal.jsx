import { Modal, Button } from '@okjt/ui';
import { useMemo, useState } from 'react';
import { FileText, MessageCircle, Search } from 'lucide-react';

const SENT_STATUSES = ['sent', 'opened', 'responded'];

const isInviteSent = (guest) => SENT_STATUSES.includes(guest.invitation?.status);

// Tracks WhatsApp invites sent one by one. Ticks are saved to the guest's
// invitation status, so progress is kept across sessions and devices.
export default function WhatsAppChecklistModal({ isOpen, onClose, guests, onDownloadPdf, onOpenChat, onToggleSent }) {
  const [hideSent, setHideSent] = useState(false);
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState('az'); // az | za | unsent
  const [busyId, setBusyId] = useState(null);
  const [pending, setPending] = useState({}); // optimistic ticks: guestId -> bool

  const withPhone = useMemo(() => guests.filter(g => g.phone), [guests]);
  const sentState = (g) => (g.id in pending ? pending[g.id] : isInviteSent(g));
  const sentCount = withPhone.filter(sentState).length;
  const q = query.trim().toLowerCase();
  const qDigits = q.replace(/\D/g, '');
  const rows = withPhone
    .filter(g => !hideSent || !sentState(g))
    .filter(g => !q
      || g.name?.toLowerCase().includes(q)
      || g.unique_code?.toLowerCase().includes(q)
      || g.email?.toLowerCase().includes(q)
      || (qDigits.length >= 3 && String(g.phone).replace(/\D/g, '').includes(qDigits)))
    .sort((a, b) => {
      if (sortBy === 'unsent' && sentState(a) !== sentState(b)) return sentState(a) ? 1 : -1;
      const byName = (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' });
      return sortBy === 'za' ? -byName : byName;
    });

  if (!isOpen) return null;

  const toggle = async (guest) => {
    const next = !sentState(guest);
    setPending(p => ({ ...p, [guest.id]: next }));
    try {
      await onToggleSent(guest, next);
    } catch {
      setPending(p => ({ ...p, [guest.id]: !next }));
    }
  };

  const downloadPdf = async (guest) => {
    setBusyId(guest.id);
    try {
      await onDownloadPdf(guest);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      sheet
      maxWidth="3xl"
      title="WhatsApp checklist"
      description="Open each chat (message and RSVP link are pre-filled), attach the guest's PDF, send, then tick it off."
    >
      <div className="sticky -top-6 z-10 -mx-5 -mt-6 border-b border-line bg-surface px-5 py-4 sm:-mx-8 sm:px-8 flex flex-wrap items-center justify-between gap-3">
        <div className="flex-1 min-w-[160px]">
          <p className="text-sm font-medium text-tone-700">{sentCount} of {withPhone.length} sent</p>
          <div className="mt-1 h-2 bg-tone-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-green-500 transition-all"
              style={{ width: `${withPhone.length ? (sentCount / withPhone.length) * 100 : 0}%` }}
            />
          </div>
        </div>
        <div className="w-full flex flex-col sm:flex-row gap-2 order-last">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-tone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, phone or code…"
              aria-label="Search guests"
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-tone-200 bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-green-500/30"
            />
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Sort guests"
            className="py-2 px-3 rounded-lg border border-tone-200 bg-surface text-sm text-tone-700"
          >
            <option value="az">Name A–Z</option>
            <option value="za">Name Z–A</option>
            <option value="unsent">Not sent first</option>
          </select>
        </div>
        <label className="flex items-center gap-2 text-xs text-tone-600 cursor-pointer">
          <input type="checkbox" checked={hideSent} onChange={(e) => setHideSent(e.target.checked)} />
          Hide sent
        </label>
      </div>

      <ul className="-mx-5 -mb-6 divide-y divide-line sm:-mx-8">
        {rows.length === 0 && (
          <li className="p-8 text-center text-sm text-tone-400">
            {withPhone.length === 0 ? 'No guests with phone numbers.' : q ? `No guests match "${query.trim()}".` : 'All done — every invite is ticked off.'}
          </li>
        )}
        {rows.map(guest => {
          const sent = sentState(guest);
          return (
            <li key={guest.id} className={`flex items-center gap-3 px-5 py-3 sm:px-8 ${sent ? 'bg-green-50/50' : ''}`}>
              <input
                type="checkbox"
                checked={sent}
                onChange={() => toggle(guest)}
                aria-label={`Mark ${guest.name} as sent`}
                className="w-5 h-5 accent-green-600 shrink-0"
              />
              <div className={`flex-1 min-w-0 ${sent ? 'opacity-60' : ''}`}>
                <p className="text-sm font-semibold text-tone-800 truncate">{guest.name}</p>
                <p className="text-[11px] text-tone-500 font-mono truncate">{guest.phone} · {guest.unique_code}</p>
              </div>
              <Button
                size="sm"
                icon={FileText}
                loading={busyId === guest.id}
                onClick={() => downloadPdf(guest)}
                disabled={busyId !== null}
                className="shrink-0"
                title="Download this guest's PDF"
              >
                <span className="hidden sm:inline">PDF</span>
              </Button>
              <Button
                size="sm"
                variant="secondary"
                icon={MessageCircle}
                onClick={() => onOpenChat(guest)}
                className="shrink-0"
                title="Open WhatsApp chat"
              >
                <span className="hidden sm:inline">Chat</span>
              </Button>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}
