<?php

namespace App\Services\Plan;

use App\Models\Suggestion;
use App\Models\Task;
use App\Tenancy\CurrentWedding;
use Illuminate\Support\Carbon;

/**
 * Records suggestions (trigger → suggested to-dos) and applies them. A rule
 * raises a suggestion once per subject; automatic ones add their to-dos at
 * once, the rest wait for a person. To-dos are dated from the wedding day
 * when it's known (days_before; negative = after), or given a fixed date.
 */
class SuggestionEngine
{
    /**
     * @param  list<array{title: string, category?: string, days_before?: int, due_date?: string, notes?: string, priority?: string}>  $tasks
     */
    public function raise(string $rule, string $subjectKey, string $title, ?string $detail, array $tasks, bool $automatic = false): Suggestion
    {
        $suggestion = Suggestion::firstOrCreate(
            ['rule' => $rule, 'subject_key' => $subjectKey],
            ['title' => $title, 'detail' => $detail, 'tasks' => $tasks, 'automatic' => $automatic, 'status' => 'pending'],
        );

        if ($suggestion->wasRecentlyCreated && $automatic) {
            $this->accept($suggestion, null);
        }

        return $suggestion;
    }

    /** Add the suggestion's to-dos (skipping any the list already has) and mark it accepted. */
    public function accept(Suggestion $suggestion, ?int $userId): int
    {
        if ($suggestion->status !== 'pending') {
            return 0;
        }
        $have = Task::pluck('title')->map(fn ($t) => mb_strtolower($t))->all();
        $date = CurrentWedding::get()?->event_date;
        $order = (int) Task::max('order');
        $added = 0;

        foreach ($suggestion->tasks as $task) {
            if (in_array(mb_strtolower($task['title']), $have, true)) {
                continue;
            }
            Task::create([
                'title' => $task['title'],
                'notes' => $task['notes'] ?? null,
                'category' => $task['category'] ?? 'general',
                'priority' => $task['priority'] ?? 'normal',
                'due_date' => $this->due($task, $date),
                'created_by' => $userId,
                'order' => ++$order,
            ]);
            $added++;
        }
        $suggestion->forceFill(['status' => 'accepted', 'decided_by' => $userId, 'decided_at' => now()])->save();

        return $added;
    }

    public function dismiss(Suggestion $suggestion, int $userId): void
    {
        $suggestion->forceFill(['status' => 'dismissed', 'decided_by' => $userId, 'decided_at' => now()])->save();
    }

    /** The to-dos a suggestion would add, dated, for showing before it's accepted. */
    public function preview(Suggestion $suggestion): array
    {
        $date = CurrentWedding::get()?->event_date;

        return array_map(fn ($t) => ['title' => $t['title'], 'due_date' => $this->due($t, $date)], $suggestion->tasks);
    }

    private function due(array $task, $weddingDate): ?string
    {
        if (! empty($task['due_date'])) {
            return $task['due_date'];
        }
        if (! isset($task['days_before']) || ! $weddingDate) {
            return null;
        }
        $due = Carbon::parse($weddingDate)->subDays($task['days_before']);

        // Already past? Leave it undated rather than overdue on day one.
        return $due->isPast() && $task['days_before'] > 0 ? null : $due->toDateString();
    }
}
