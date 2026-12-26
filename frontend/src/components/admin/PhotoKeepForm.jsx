import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { Button } from '@okjt/ui';
import { AdminTextarea } from '@okjt/dashboard';

/** Why a photo someone asked to have removed goes back on the website. */
export default function PhotoKeepForm({ request, saving, onSave }) {
  const [outcome, setOutcome] = useState('');
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSave(outcome.trim()); }} className="space-y-4">
      <p className="text-sm text-tone-500">Only put it back if it doesn’t show {request.relation === 'my_child' ? `${request.name}’s child` : request.name}. Say why, in case they ask.</p>
      <AdminTextarea label="Reason" required rows={3} value={outcome} onChange={(e) => setOutcome(e.target.value)} />
      <Button edit type="submit" variant="secondary" fullWidth loading={saving} disabled={!outcome.trim()} icon={RotateCcw}>Put It Back</Button>
    </form>
  );
}
