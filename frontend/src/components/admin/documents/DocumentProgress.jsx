import { useEffect, useState } from 'react';
import { Check, FileSearch, ListChecks, Link2, Upload } from 'lucide-react';

/**
 * What Naoa is doing with a document right now. Every stage comes from the
 * server as it happens (no timers pretending to work); after ten seconds it
 * says how long it has been, and you can leave: reading carries on in the
 * background. Motion is decorative only and stops for reduced motion.
 */
const STAGES = [
  { id: 'uploaded', label: 'Uploaded', icon: Upload },
  { id: 'reading', label: 'Reading the document', icon: FileSearch },
  { id: 'checking', label: 'Checking the sums', icon: ListChecks },
  { id: 'matching', label: 'Matching it to your budget', icon: Link2 },
];

export default function DocumentProgress({ document: doc }) {
  const current = STAGES.findIndex((s) => s.id === doc.stage);
  const startedAt = doc.stage_log?.[0]?.at ? new Date(doc.stage_log[0].at).getTime() : Date.now();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const seconds = Math.max(0, Math.round((now - startedAt) / 1000));

  return (
    <div>
      <ol className="space-y-2">
        {STAGES.map((stage, i) => {
          const state = i < current ? 'done' : i === current ? 'now' : 'next';
          const Icon = state === 'done' ? Check : stage.icon;
          return (
            <li key={stage.id} className={`flex items-center gap-3 text-sm ${state === 'next' ? 'text-tone-400' : 'text-body'}`}>
              <span className={`grid h-7 w-7 place-items-center rounded-full ${state === 'done' ? 'bg-positive text-white' : state === 'now' ? 'bg-ink text-white motion-safe:animate-pulse' : 'bg-line'}`}>
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span className={state === 'now' ? 'font-semibold' : ''}>{stage.label}</span>
            </li>
          );
        })}
      </ol>
      {/* Announced once per stage change, not every second. */}
      <p className="sr-only" role="status">{STAGES[current]?.label || 'Waiting'}</p>
      {seconds >= 10 && (
        <p className="mt-3 text-xs text-tone-500">
          {seconds} seconds so far. You can close this; we’ll keep reading and it will wait here for you.
        </p>
      )}
    </div>
  );
}
