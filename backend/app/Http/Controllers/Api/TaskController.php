<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Task;
use App\Services\SuggestedTasks;
use App\Tenancy\CurrentWedding;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** The wedding's to-do list: tasks, who they're for, and when to remind them. */
class TaskController extends Controller
{
    use ApiResponse;

    public function index(): JsonResponse
    {
        $wedding = CurrentWedding::get();

        return $this->successResponse([
            'tasks' => Task::with('assignee:id,name')->orderByRaw('completed_at is not null')
                ->orderByRaw('due_date is null')->orderBy('due_date')->orderBy('order')->orderBy('id')->get(),
            'people' => $wedding ? $wedding->members()->orderBy('users.name')->get(['users.id', 'users.name'])->map->only(['id', 'name'])->values() : [],
            'categories' => Task::CATEGORIES,
            'priorities' => Task::PRIORITIES,
            'wedding_date' => $wedding?->event_date?->toDateString(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $task = Task::create($this->validated($request) + [
            'created_by' => $request->user()->id,
            'order' => (int) Task::max('order') + 1,
        ]);

        return $this->createdResponse($task->load('assignee:id,name'));
    }

    public function update(Request $request, Task $task): JsonResponse
    {
        $validated = $this->validated($request);
        // A new reminder time means a new reminder.
        $newRemindAt = isset($validated['remind_at']) ? now()->parse($validated['remind_at']) : null;
        if (array_key_exists('remind_at', $validated) && $task->remind_at?->timestamp !== $newRemindAt?->timestamp) {
            $validated['reminded_at'] = null;
        }
        $task->update($validated);

        return $this->successResponse($task->load('assignee:id,name'));
    }

    /** Tick a task off, or open it again. */
    public function toggle(Request $request, Task $task): JsonResponse
    {
        $task->update($task->completed_at
            ? ['completed_at' => null, 'completed_by' => null]
            : ['completed_at' => now(), 'completed_by' => $request->user()->id]);

        return $this->successResponse($task->load('assignee:id,name'));
    }

    public function destroy(Task $task): JsonResponse
    {
        $task->delete();

        return $this->deletedResponse('Task deleted');
    }

    /** Add the suggested checklist (skipping any task already on the list). */
    public function suggest(SuggestedTasks $suggested): JsonResponse
    {
        $added = $suggested->addTo(CurrentWedding::get());

        return $this->successResponse(['added' => $added], $added ? "Added {$added} suggested tasks" : 'You already have every suggested task');
    }

    private function validated(Request $request): array
    {
        $wedding = CurrentWedding::get();

        return $request->validate([
            'title' => 'required|string|max:255',
            'notes' => 'nullable|string|max:2000',
            'category' => ['sometimes', Rule::in(Task::CATEGORIES)],
            'priority' => ['sometimes', Rule::in(Task::PRIORITIES)],
            'due_date' => 'nullable|date',
            'remind_at' => 'nullable|date',
            // Only someone on this wedding can be given a task.
            'assigned_to' => ['nullable', 'integer', Rule::exists('wedding_user', 'user_id')->where('wedding_id', $wedding?->id)],
            'budget_item_id' => ['nullable', 'integer', Rule::exists('budget_items', 'id')->where('wedding_id', $wedding?->id)],
        ]);
    }
}
