import { HelpCircle } from 'lucide-react';

/** "Not yet confirmed": kept in the guide, but research hasn't confirmed it. */
export default function UnconfirmedBadge({ className = '', compact = false }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 ${className}`}
      title="We kept this, but haven’t yet found two independent sources that confirm it. Check it with your elders."
    >
      <HelpCircle className="h-3 w-3" aria-hidden="true" />
      {compact ? 'Unconfirmed' : 'Not yet confirmed'}
    </span>
  );
}
