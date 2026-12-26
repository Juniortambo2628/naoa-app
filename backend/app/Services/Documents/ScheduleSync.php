<?php

namespace App\Services\Documents;

use App\Models\BudgetItem;
use App\Models\Contract;
use App\Models\PaymentStage;
use App\Models\Task;
use App\Models\Wedding;
use App\Tenancy\CurrentWedding;

/**
 * Keeps a budget line's payment schedule, its to-dos and its due date in step
 * with what has been paid. Payments fill the stages in order: a stage is paid
 * once the payments so far cover it and every stage before it. Each unpaid
 * stage has one to-do, which is ticked off when the stage is covered and
 * reopened if a payment is removed.
 *
 * Call after anything that changes a line's payments or its contract.
 */
class ScheduleSync
{
    /** Whether the line has a schedule (if not, the caller keeps its single "pay the balance" to-do). */
    public function sync(BudgetItem $item, ?int $userId = null): bool
    {
        $contract = $item->contract()->with('stages', 'vendor')->first();
        if (! $contract || $contract->stages->isEmpty()) {
            return false;
        }

        // The stages replace the single balance to-do.
        Task::where('budget_item_id', $item->id)->whereNull('payment_stage_id')->whereNull('completed_at')
            ->where('title', 'like', 'Pay the balance%')->delete();

        $vendor = $contract->vendor?->name ?? $item->vendor ?? 'the vendor';
        $nextDue = null;

        foreach ($this->describe($item->fresh('payments'), $contract) as $row) {
            /** @var PaymentStage $stage */
            $stage = $row['stage'];
            $task = Task::where('payment_stage_id', $stage->id)->first();

            if ($stage->refundable) {
                $task ??= Task::create($this->taskFields($stage, $item, $userId) + [
                    'title' => sprintf('Pay the refundable %s of %s %s to %s (you get this back)', lcfirst($stage->label), $contract->currency, number_format($row['amount']), $vendor),
                ]);

                continue;
            }

            if ($row['paid']) {
                if ($task && ! $task->completed_at) {
                    $task->update(['completed_at' => now(), 'completed_by' => $userId]);
                }

                continue;
            }

            $nextDue ??= $stage->due_date;
            $fields = [
                'title' => $row['amount'] > 0
                    ? sprintf('Pay %s %s to %s: %s', $contract->currency, number_format($row['outstanding']), $vendor, lcfirst($stage->label))
                    : sprintf('Pay %s%% to %s: %s', rtrim(rtrim(number_format((float) $stage->percent, 1), '0'), '.'), $vendor, lcfirst($stage->label)),
                'due_date' => $stage->due_date,
                'completed_at' => null,
                'completed_by' => null,
            ];
            $task ? $task->update($fields) : Task::create($this->taskFields($stage, $item, $userId) + $fields);
        }

        $item->update(['due_date' => $nextDue]);

        return true;
    }

    /**
     * Each stage with how much of it is covered by the payments so far.
     *
     * @return list<array{stage: PaymentStage, amount: float, paid: bool, outstanding: float}>
     */
    public function describe(BudgetItem $item, ?Contract $contract = null): array
    {
        $contract ??= $item->contract()->with('stages')->first();
        if (! $contract) {
            return [];
        }

        $left = $item->paid;
        $rows = [];
        foreach ($contract->stages as $stage) {
            // A contract that gives shares but no fee (the price is on a separate invoice) follows the line's cost.
            $amount = $stage->amount > 0 ? $stage->amount : round($item->cost * ($stage->percent ?? 0) / 100, 2);
            if ($stage->refundable) {
                $rows[] = ['stage' => $stage, 'amount' => $amount, 'paid' => false, 'outstanding' => $amount];

                continue;
            }
            $covered = min($left, $amount);
            $left = round($left - $covered, 2);
            $outstanding = round($amount - $covered, 2);
            $rows[] = ['stage' => $stage, 'amount' => $amount, 'paid' => $amount > 0 && $outstanding < 1, 'outstanding' => $outstanding];
        }

        return $rows;
    }

    /** The schedule as the budget page shows it. */
    public function present(BudgetItem $item): array
    {
        return array_map(fn ($row) => [
            'id' => $row['stage']->id,
            'label' => $row['stage']->label,
            'percent' => $row['stage']->percent,
            'amount' => $row['amount'],
            'due_date' => $row['stage']->due_date?->toDateString(),
            'due_rule' => $row['stage']->due_rule,
            'refundable' => $row['stage']->refundable,
            'paid' => $row['paid'],
            'outstanding' => $row['outstanding'],
        ], $this->describe($item, $item->relationLoaded('contract') ? $item->contract : null));
    }

    /**
     * The wedding date moved: dates set relative to it move with it, for
     * contracts that follow the wedding date, along with their to-dos.
     */
    public function reschedule(Wedding $wedding): void
    {
        CurrentWedding::run($wedding, function () use ($wedding) {
            $date = $wedding->event_date?->toDateString();

            foreach (Contract::where('follows_wedding_date', true)->with('stages', 'budgetItem')->get() as $contract) {
                $contract->update(['event_date' => $date]);

                foreach ($contract->stages as $stage) {
                    if (DueDates::followsEvent($stage->due_rule)) {
                        $stage->update(['due_date' => DueDates::resolve($stage->due_rule, $stage->due_offset_days, null, $date)]);
                    }
                }
                foreach (Task::where('contract_id', $contract->id)->whereNull('payment_stage_id')->whereNull('completed_at')->get() as $task) {
                    if ($task->due_rule && DueDates::followsEvent($task->due_rule)) {
                        $task->update(['due_date' => DueDates::resolve($task->due_rule, $task->due_offset_days, null, $date)]);
                    }
                }
                if ($contract->budgetItem) {
                    $this->sync($contract->budgetItem);
                }
            }
        });
    }

    private function taskFields(PaymentStage $stage, BudgetItem $item, ?int $userId): array
    {
        return [
            'category' => 'budget',
            'priority' => 'normal',
            'due_date' => $stage->due_date,
            'budget_item_id' => $item->id,
            'payment_stage_id' => $stage->id,
            'contract_id' => $stage->contract_id,
            'created_by' => $userId,
            'order' => (int) Task::max('order') + 1,
        ];
    }
}
