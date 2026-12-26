<?php

namespace App\Services\Documents;

use App\Models\Bill;
use App\Models\BudgetItem;
use App\Models\BudgetPayment;
use App\Models\Document;
use App\Models\Task;
use App\Models\User;
use App\Models\Vendor;
use Illuminate\Support\Facades\DB;

/**
 * Applies a reviewed document to the wedding. Nothing here runs until a person
 * confirms; the decisions (which vendor, which budget line, new bill or a
 * version of an existing one) come from the review, defaulting to what
 * DocumentMatcher proposed.
 *
 * - new bill:      the bill becomes the budget line's agreed price
 * - revise:        the new bill replaces the older one, which is kept as history
 * - older:         an earlier version uploaded late; kept as history only
 * - duplicate:     the same bill again; nothing changes
 *
 * A deposit shown on the bill is recorded once (never again for a revision
 * that shows the same deposit), and an open "pay the balance" to-do follows
 * the current bill.
 */
class DocumentApplier
{
    public function __construct(private ScheduleSync $schedule, private ConflictDetector $conflicts, private PaymentApplier $payments) {}

    /**
     * @param  array{vendor_id?: ?int, budget_item_id?: ?int, bill_action?: string, related_bill_id?: ?int, record_deposit?: bool}  $decisions
     * @return array{bill: ?Bill, budget_item: ?BudgetItem, payment: ?BudgetPayment, task: ?Task}
     */
    public function apply(Document $document, array $fields, array $decisions, User $user): array
    {
        return DB::transaction(function () use ($document, $fields, $decisions, $user) {
            $action = $decisions['bill_action'] ?? 'new';

            if ($action === 'duplicate') {
                $document->forceFill([
                    'status' => 'duplicate', 'kind' => $fields['kind'], 'confirmed_at' => now(), 'confirmed_by' => $user->id,
                ])->save();

                return ['bill' => null, 'budget_item' => null, 'payment' => null, 'task' => null];
            }

            $related = in_array($action, ['revise', 'older'], true) && ! empty($decisions['related_bill_id'])
                ? Bill::findOrFail($decisions['related_bill_id'])
                : null;

            $vendor = $this->vendor($fields, $decisions['vendor_id'] ?? $related?->vendor_id);
            $item = $this->budgetItem($fields, $vendor, $decisions['budget_item_id'] ?? $related?->budget_item_id);
            $bill = $this->createBill($document, $fields, $vendor, $item, $action, $related);

            if ($bill->status === 'current') {
                $item->update(['actual' => $bill->total, 'due_date' => $bill->due_on ?? $item->due_date]);
            }

            $payment = ($decisions['record_deposit'] ?? true) ? $this->recordDeposit($document, $bill, $item) : null;
            if ($decisions['apply_credit'] ?? false) {
                foreach ($vendor->credits()->whereNull('applied_at')->get() as $credit) {
                    $this->payments->applyCredit($credit, $item, $user, sync: false);
                }
            }
            // A contract's schedule, when there is one, takes the place of the single balance to-do.
            $task = null;
            if (! $this->schedule->sync($item->fresh(), $user->id) && $bill->status === 'current') {
                $task = $this->balanceTask($bill, $item->fresh(), $vendor, $fields, $user);
            }
            $this->conflicts->run();

            $document->forceFill([
                'status' => 'confirmed', 'kind' => $fields['kind'], 'confirmed_at' => now(), 'confirmed_by' => $user->id,
            ])->save();

            return ['bill' => $bill->load('lines'), 'budget_item' => $item->fresh('payments'), 'payment' => $payment, 'task' => $task];
        });
    }

    public function vendor(array $fields, ?int $vendorId): Vendor
    {
        $details = array_filter([
            'phone' => $fields['vendor']['phone'] ?? null,
            'email' => $fields['vendor']['email'] ?? null,
            'kra_pin' => $fields['vendor']['kra_pin'] ?? null,
        ]);

        if ($vendorId) {
            $vendor = Vendor::findOrFail($vendorId);
            // Fill gaps only; never overwrite what someone already entered.
            $vendor->fill(array_filter($details, fn ($v, $k) => empty($vendor->{$k}), ARRAY_FILTER_USE_BOTH));
        } else {
            $vendor = new Vendor(['name' => $fields['vendor']['name'] ?? 'Unnamed vendor'] + $details);
        }

        if ($fields['payment_details'] ?? []) {
            $known = $vendor->payment_methods ?? [];
            foreach ($fields['payment_details'] as $method) {
                if (! in_array($method, $known, false)) {
                    $known[] = $method;
                }
            }
            $vendor->payment_methods = $known;
        }
        $vendor->save();

        return $vendor;
    }

    public function budgetItem(array $fields, Vendor $vendor, ?int $itemId): BudgetItem
    {
        if ($itemId) {
            $item = BudgetItem::findOrFail($itemId);
            $item->forceFill(['vendor_id' => $vendor->id, 'vendor' => $item->vendor ?: $vendor->name, 'vendor_phone' => $item->vendor_phone ?: $vendor->phone])->save();

            return $item;
        }

        $category = $fields['category'] ?? 'other';
        $label = BudgetItem::LABELS[$category] ?? 'Other costs';
        $item = BudgetItem::create([
            'category' => $category,
            'name' => "{$label} – {$vendor->name}",
            'vendor' => $vendor->name,
            'vendor_phone' => $vendor->phone,
            'estimated' => $fields['total'] ?? 0,
            'order' => (int) BudgetItem::max('order') + 1,
        ]);
        $item->forceFill(['vendor_id' => $vendor->id])->save();

        return $item;
    }

    private function createBill(Document $document, array $fields, Vendor $vendor, BudgetItem $item, string $action, ?Bill $related): Bill
    {
        $bill = Bill::create([
            'vendor_id' => $vendor->id,
            'budget_item_id' => $item->id,
            'document_id' => $document->id,
            'version_of_id' => $action === 'revise' ? $related?->id : null,
            'kind' => $fields['kind'] === 'quote' ? 'quote' : 'invoice',
            'status' => $action === 'older' ? 'superseded' : 'current',
            'number' => $fields['number'],
            'issued_on' => $fields['issued_on'],
            'due_on' => $fields['due_on'],
            'valid_until' => $fields['valid_until'] ?? null,
            'currency' => $fields['currency'] ?? 'KES',
            'total' => $fields['total'] ?? 0,
            'deposit_paid' => $fields['deposit_paid'] ?? 0,
            'balance' => $fields['balance'] ?? 0,
            'terms' => $fields['payment_terms'] ?? [],
        ]);

        foreach ($fields['lines'] as $i => $line) {
            $bill->lines()->create($line + ['included' => (float) $line['amount'] === 0.0, 'order' => $i]);
        }

        if ($action === 'revise' && $related) {
            $related->update(['status' => 'superseded']);
        }
        if ($action === 'older' && $related) {
            // Slot the late arrival into the history: the current bill now follows it.
            $previous = $related->version_of_id;
            $related->update(['version_of_id' => $bill->id]);
            $bill->update(['version_of_id' => $previous]);
        }

        return $bill;
    }

    private function recordDeposit(Document $document, Bill $bill, BudgetItem $item): ?BudgetPayment
    {
        $deposit = (float) $bill->deposit_paid;
        if ($deposit <= 0 || $item->payments()->where('amount', $deposit)->exists()) {
            return null;
        }

        $payment = $item->payments()->create([
            'amount' => $deposit,
            'paid_on' => $bill->issued_on ?? now()->toDateString(),
            'method' => 'other',
            'note' => 'Deposit shown on '.($bill->number ? "bill {$bill->number}" : 'the uploaded bill'),
        ]);
        $payment->forceFill(['source' => 'document', 'document_id' => $document->id])->save();

        return $payment;
    }

    /** One open "pay the balance" to-do per budget line, kept in step with the current bill. */
    private function balanceTask(Bill $bill, BudgetItem $item, Vendor $vendor, array $fields, User $user): ?Task
    {
        $task = Task::where('budget_item_id', $item->id)->whereNull('completed_at')
            ->where('title', 'like', 'Pay the balance%')->first();

        if ($item->balance <= 0) {
            $task?->update(['completed_at' => now(), 'completed_by' => $user->id]);

            return $task;
        }

        $attributes = [
            'title' => sprintf('Pay the balance of %s %s to %s', $bill->currency, number_format($item->balance), $vendor->name),
            'notes' => $this->paymentNotes($fields['payment_details'] ?? []),
            'category' => 'budget',
            'priority' => 'normal',
            'due_date' => $bill->due_on,
            'budget_item_id' => $item->id,
        ];

        if ($task) {
            $task->update($attributes);

            return $task;
        }

        return Task::create($attributes + ['created_by' => $user->id, 'order' => (int) Task::max('order') + 1]);
    }

    private function paymentNotes(array $details): ?string
    {
        $labels = ['mpesa_number' => 'M-Pesa number', 'mpesa_paybill' => 'M-Pesa paybill', 'mpesa_till' => 'M-Pesa till', 'bank' => 'Bank account', 'other' => 'Pay to'];
        $lines = array_map(fn ($d) => ($labels[$d['method']] ?? 'Pay to').': '.$d['number'].($d['account'] ? ', account '.$d['account'] : ''), $details);

        return $lines ? "How to pay:\n".implode("\n", $lines) : null;
    }
}
