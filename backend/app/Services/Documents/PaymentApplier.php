<?php

namespace App\Services\Documents;

use App\Models\BudgetItem;
use App\Models\BudgetPayment;
use App\Models\Document;
use App\Models\Task;
use App\Models\User;
use App\Models\Vendor;
use App\Models\VendorCredit;
use Illuminate\Support\Facades\DB;

/**
 * Applies a reviewed payment receipt. A payment against a budget line is
 * recorded there. Money the vendor holds that isn't against a bill yet (paid
 * before the invoice existed, or marked as an overpayment) is kept as a
 * credit with that vendor until a person applies it to a budget line.
 */
class PaymentApplier
{
    public function __construct(private ScheduleSync $schedule) {}

    /**
     * @param  array{payment_action?: string, vendor_id?: ?int, budget_item_id?: ?int}  $decisions
     * @return array{payment: ?BudgetPayment, credit: ?VendorCredit, budget_item: ?BudgetItem}
     */
    public function apply(Document $document, array $fields, array $decisions, User $user, Vendor $vendor): array
    {
        return DB::transaction(function () use ($document, $fields, $decisions, $user, $vendor) {
            $action = $decisions['payment_action'] ?? 'credit';
            $pay = $fields['payment'];
            $done = fn (string $status) => $document->forceFill([
                'status' => $status, 'kind' => 'receipt', 'confirmed_at' => now(), 'confirmed_by' => $user->id,
            ])->save();

            if ($action === 'duplicate') {
                $done('duplicate');

                return ['payment' => null, 'credit' => null, 'budget_item' => null];
            }

            $item = ! empty($decisions['budget_item_id']) ? BudgetItem::findOrFail($decisions['budget_item_id']) : null;

            if ($action === 'payment' && $item) {
                $payment = $this->record($item, $pay['amount'], $pay['paid_on'], $pay['method'], $pay['reference'], 'From an uploaded receipt', 'document', $document->id);
                $this->afterPayment($item, $user->id);
                $done('confirmed');

                return ['payment' => $payment, 'credit' => null, 'budget_item' => $item->fresh('payments')];
            }

            $credit = VendorCredit::create([
                'vendor_id' => $vendor->id, 'document_id' => $document->id, 'amount' => $pay['amount'],
                'paid_on' => $pay['paid_on'], 'method' => $pay['method'], 'reference' => $pay['reference'],
            ]);
            $done('confirmed');

            return ['payment' => null, 'credit' => $credit, 'budget_item' => null];
        });
    }

    /** Turn a credit into a payment on a budget line. */
    public function applyCredit(VendorCredit $credit, BudgetItem $item, User $user, bool $sync = true): BudgetPayment
    {
        return DB::transaction(function () use ($credit, $item, $user, $sync) {
            $payment = $this->record($item, $credit->amount, $credit->paid_on?->toDateString(), $credit->method, $credit->reference, 'Paid before the bill', 'credit', $credit->document_id);
            $credit->update(['budget_payment_id' => $payment->id, 'applied_at' => now()]);
            if ($sync) {
                $this->afterPayment($item, $user->id);
            }

            return $payment;
        });
    }

    /** After a line's payments change: follow its schedule, or refresh its single balance to-do. */
    public function afterPayment(BudgetItem $item, ?int $userId): void
    {
        $item = $item->fresh('payments');
        if ($this->schedule->sync($item, $userId)) {
            return;
        }

        $task = Task::where('budget_item_id', $item->id)->whereNull('payment_stage_id')->whereNull('completed_at')
            ->where('title', 'like', 'Pay the balance%')->first();
        if (! $task) {
            return;
        }
        if ($item->balance <= 0) {
            $task->update(['completed_at' => now(), 'completed_by' => $userId]);

            return;
        }
        $currency = $item->bills()->where('status', 'current')->value('currency') ?? 'KES';
        $task->update(['title' => sprintf('Pay the balance of %s %s to %s', $currency, number_format($item->balance), $item->vendor ?: 'the vendor')]);
    }

    private function record(BudgetItem $item, float $amount, ?string $paidOn, string $method, ?string $reference, string $note, string $source, ?int $documentId): BudgetPayment
    {
        $payment = $item->payments()->create([
            'amount' => $amount, 'paid_on' => $paidOn ?? now()->toDateString(), 'method' => $method,
            'reference' => $reference, 'note' => $note,
        ]);
        $payment->forceFill(['source' => $source, 'document_id' => $documentId])->save();

        return $payment;
    }
}
