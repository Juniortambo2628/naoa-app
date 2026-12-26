<?php

namespace App\Services\Documents;

use App\Models\Contract;
use App\Models\Document;
use App\Models\Task;
use App\Models\User;
use App\Tenancy\CurrentWedding;
use Illuminate\Support\Facades\DB;

/**
 * Applies a reviewed contract to a budget line: the agreed fee, the payment
 * stages with their due dates, and a to-do for every deadline the contract
 * sets (final guest numbers, menu changes, the room list, delivery). A newer
 * contract for the same line replaces the older one.
 */
class ContractApplier
{
    public function __construct(private DocumentApplier $bills, private ScheduleSync $schedule, private ConflictDetector $conflicts) {}

    /**
     * @param  array{vendor_id?: ?int, budget_item_id?: ?int}  $decisions
     * @return array{contract: Contract, budget_item: mixed, tasks: mixed}
     */
    public function apply(Document $document, array $fields, array $decisions, User $user): array
    {
        return DB::transaction(function () use ($document, $fields, $decisions, $user) {
            $terms = $fields['contract'];
            $vendor = $this->bills->vendor($fields, $decisions['vendor_id'] ?? null);
            $item = $this->bills->budgetItem(['total' => $terms['value']] + $fields, $vendor, $decisions['budget_item_id'] ?? null);

            foreach (Contract::where('budget_item_id', $item->id)->get() as $old) {
                Task::where('contract_id', $old->id)->whereNull('completed_at')->delete();
                $old->delete();
            }

            $weddingDate = CurrentWedding::get()?->event_date?->toDateString();
            $eventDate = $terms['event_date'] ?? $weddingDate;

            $contract = Contract::create([
                'vendor_id' => $vendor->id,
                'budget_item_id' => $item->id,
                'document_id' => $document->id,
                'value' => $terms['value'],
                'currency' => $fields['currency'] ?? 'KES',
                'signed' => $terms['signed'],
                'event_date' => $eventDate,
                'follows_wedding_date' => $terms['event_date'] === null || $terms['event_date'] === $weddingDate,
                'service_start' => $terms['service_start'],
                'service_end' => $terms['service_end'],
                'music_off_by' => $terms['music_off_by'],
                'deadlines' => $terms['deadlines'],
            ]);

            foreach ($terms['stages'] as $i => $stage) {
                $fixed = $stage['date'] ?? ($stage['due_rule'] === 'on_signing' ? now()->toDateString() : null);
                $contract->stages()->create([
                    'budget_item_id' => $item->id,
                    'label' => $stage['label'],
                    'percent' => $stage['effective_percent'],
                    'amount' => $stage['computed_amount'] ?? 0,
                    'due_rule' => $stage['due_rule'],
                    'due_offset_days' => $stage['offset_days'],
                    'due_date' => DueDates::resolve($stage['due_rule'], $stage['offset_days'], $fixed, $eventDate),
                    'refundable' => $stage['refundable'],
                    'order' => $i,
                ]);
            }

            // The agreed fee becomes the line's price unless a bill has already set it.
            if ($terms['value'] !== null && ! $item->bills()->where('status', 'current')->exists()) {
                $item->update(['actual' => $terms['value']]);
            }

            foreach ($terms['deadlines'] as $deadline) {
                Task::create([
                    'title' => "{$deadline['label']} ({$vendor->name})",
                    'category' => 'vendors',
                    'priority' => 'normal',
                    'due_date' => DueDates::resolve($deadline['due_rule'], $deadline['offset_days'], $deadline['date'], $eventDate),
                    'budget_item_id' => $item->id,
                    'contract_id' => $contract->id,
                    'due_rule' => $deadline['due_rule'],
                    'due_offset_days' => $deadline['offset_days'],
                    'created_by' => $user->id,
                    'order' => (int) Task::max('order') + 1,
                ]);
            }

            $this->schedule->sync($item->fresh(), $user->id);
            $document->forceFill([
                'status' => 'confirmed', 'kind' => 'contract', 'confirmed_at' => now(), 'confirmed_by' => $user->id,
            ])->save();
            $this->conflicts->run();

            return [
                'contract' => $contract->load('stages'),
                'budget_item' => $item->fresh('payments'),
                'tasks' => Task::where('contract_id', $contract->id)->orderBy('due_date')->get(),
            ];
        });
    }
}
