import { useState } from 'react';
import { Lightbulb, X } from 'lucide-react';
import { Button } from '@okjt/ui';
import { AdminModal, useAdminAction } from '@okjt/dashboard';
import { useSuggestions } from '../../../hooks/useApiHooks';
import { suggestionService } from '../../../services/api';
import { Block, Notice } from '../Page';

const niceDate = (d) => new Date(`${d}T00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * Suggestions raised by what changed in the plan (the bridal party was added,
 * an MC was chosen…): one line on the page, and a dialog that says why and
 * which to-dos each would add. Nothing is added until someone accepts, and a
 * dismissed one doesn't come back.
 */
export default function SuggestionCards({ rules = null }) {
  const { data } = useSuggestions();
  const [open, setOpen] = useState(false);
  const invalidate = [['suggestions'], ['tasks']];
  const accept = useAdminAction((id) => suggestionService.accept(id), {
    success: (res) => (res?.data?.added ? `${res.data.added} added to your to-do list` : 'Already on your to-do list'), error: 'Could not add the to-dos.', invalidate,
  });
  const dismiss = useAdminAction((id) => suggestionService.dismiss(id), { success: 'Dismissed', invalidate });

  const shown = (data || []).filter((s) => !rules || rules.includes(s.rule));
  if (!shown.length) return null;

  return (
    <>
      <Notice
        icon={Lightbulb}
        title={shown.length === 1 ? shown[0].title : `${shown.length} suggestions for your to-do list`}
        action={<Button size="sm" onClick={() => setOpen(true)}>{shown.length === 1 ? 'See the suggestion' : 'See the suggestions'}</Button>}
      />
      <AdminModal isOpen={open} onClose={() => setOpen(false)} title="Suggestions" size="lg">
        {shown.map((s) => (
          <Block key={s.id} title={s.title}>
            {s.detail && <p className="text-sm text-tone-500">{s.detail}</p>}
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-body">
              {s.tasks.map((t) => (
                <li key={t.title}>{t.title}{t.due_date && <span className="text-tone-500"> · by {niceDate(t.due_date)}</span>}</li>
              ))}
            </ul>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button edit size="sm" variant="secondary" action={accept} args={[s.id]}>
                {s.tasks.length === 1 ? 'Add this to-do' : `Add these ${s.tasks.length} to-dos`}
              </Button>
              <Button edit size="sm" icon={X} action={dismiss} args={[s.id]}>Not needed</Button>
            </div>
          </Block>
        ))}
      </AdminModal>
    </>
  );
}
