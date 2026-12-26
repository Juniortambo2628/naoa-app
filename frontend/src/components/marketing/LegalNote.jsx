import { Scale } from 'lucide-react';
import { LEGAL_NOTE } from '../../config/traditions';

/** The Marriage Act note on the traditions pages: customary marriages, consent and registration. */
export default function LegalNote({ className = '' }) {
  return (
    <div className={`flex gap-4 rounded-3xl border border-line bg-surface p-6 ${className}`}>
      <Scale className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
      <div className="text-sm leading-relaxed text-body">
        {LEGAL_NOTE.text}{' '}
        <a href={LEGAL_NOTE.source.url} target="_blank" rel="noopener noreferrer" className="font-medium text-accent-strong underline">{LEGAL_NOTE.source.label}</a>
      </div>
    </div>
  );
}
