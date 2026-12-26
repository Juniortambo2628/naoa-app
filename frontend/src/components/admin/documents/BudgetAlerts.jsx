import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@okjt/ui';
import { AdminModal, AdminSelect, useAdminAction } from '@okjt/dashboard';
import { Block, Notice } from '../Page';
import { budgetService } from '../../../services/api';

/**
 * Things for a person to look at, one line above the budget that opens them: clashes Naoa found
 * between documents ("Check" cards) and money a vendor already holds that
 * hasn't been put towards a budget line yet. Naoa changes nothing here by
 * itself; dismissing a card only hides it.
 */
export default function BudgetAlerts({ conflicts = [], credits = [], items = [], money }) {
  const [open, setOpen] = useState(false);
  const invalidate = [['budget'], ['tasks']];
  const dismiss = useAdminAction((id) => budgetService.dismissConflict(id), { success: 'Hidden', invalidate });
  const apply = useAdminAction((creditId, itemId) => budgetService.applyCredit(creditId, itemId), {
    success: 'Put towards the budget line', error: 'Could not apply the credit.', invalidate,
  });

  if (!conflicts.length && !credits.length) return null;

  const count = conflicts.length + credits.length;
  return (
    <>
      <Notice
        icon={AlertTriangle}
        tone="text-amber-600"
        title={count === 1 ? conflicts[0]?.title || `${credits[0].vendor?.name} already holds ${money(credits[0].amount)}` : `${count} things to check on your budget`}
        action={<Button size="sm" onClick={() => setOpen(true)}>Check</Button>}
      />
      <AdminModal isOpen={open} onClose={() => setOpen(false)} title="Things to check" size="lg">
        {conflicts.map((c) => (
          <Block key={c.id} title={c.title}>
            <p className="text-sm text-body">{c.message}</p>
            {c.sources?.some((s) => s.name) && (
              <p className="mt-1 text-sm text-tone-500">From {c.sources.filter((s) => s.name).map((s) => s.name).join(' and ')}</p>
            )}
            <Button edit size="sm" className="mt-3" action={dismiss} args={[c.id]}>I’ve seen this</Button>
          </Block>
        ))}
        {credits.map((credit) => <Credit key={credit.id} credit={credit} items={items} money={money} apply={apply} />)}
      </AdminModal>
    </>
  );
}

function Credit({ credit, items, money, apply }) {
  // Lines for the same vendor first; they're the likely home for the money.
  const sorted = [...items].sort((a, b) => Number(b.vendor_id === credit.vendor_id) - Number(a.vendor_id === credit.vendor_id));
  const [itemId, setItemId] = useState(sorted[0]?.vendor_id === credit.vendor_id ? String(sorted[0].id) : '');

  return (
    <Block title={`${credit.vendor?.name} Already Holds ${money(credit.amount)}`}>
      <p className="text-sm text-body">
        Paid{credit.paid_on ? ` on ${credit.paid_on}` : ''}{credit.reference ? ` (${credit.reference})` : ''} before there was a bill. It isn’t counted as paid until you put it towards a budget line.
      </p>
      {items.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <div className="w-56">
            <AdminSelect aria-label="Budget line" value={itemId} onChange={(e) => setItemId(e.target.value)}>
              <option value="">Choose a budget line…</option>
              {sorted.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </AdminSelect>
          </div>
          <Button edit size="sm" variant="secondary" disabled={!itemId} onClick={() => apply.run(credit.id, Number(itemId))}>Put towards it</Button>
        </div>
      )}
    </Block>
  );
}
