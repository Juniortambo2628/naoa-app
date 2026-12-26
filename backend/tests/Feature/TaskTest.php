<?php

namespace Tests\Feature;

use App\Mail\TaskReminder;
use App\Models\Notification;
use App\Models\Task;
use App\Models\User;
use App\Models\Wedding;
use App\Services\SuggestedTasks;
use App\Tenancy\CurrentWedding;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class TaskTest extends TestCase
{
    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        $this->owner = User::factory()->create();
    }

    public function test_create_assign_complete_and_reopen(): void
    {
        $editor = User::factory()->editor()->create();

        $task = $this->actingAs($this->owner, 'sanctum')->postJson('/api/tasks', [
            'title' => 'Book the caterer', 'category' => 'vendors', 'priority' => 'high',
            'due_date' => '2026-11-01', 'remind_at' => '2026-10-29T06:00:00Z', 'assigned_to' => $editor->id,
        ])->assertCreated()->assertJsonPath('data.assignee.name', $editor->name)->json('data');

        $this->actingAs($this->owner, 'sanctum')->postJson("/api/tasks/{$task['id']}/toggle")->assertOk()
            ->assertJsonPath('data.completed_by', $this->owner->id);
        $this->actingAs($this->owner, 'sanctum')->postJson("/api/tasks/{$task['id']}/toggle")->assertOk()
            ->assertJsonPath('data.completed_at', null);

        $data = $this->actingAs($this->owner, 'sanctum')->getJson('/api/tasks')->assertOk()->json('data');
        $this->assertCount(1, $data['tasks']);
        $this->assertContains($editor->id, array_column($data['people'], 'id'));
    }

    public function test_tasks_can_only_go_to_people_on_this_wedding(): void
    {
        $stranger = User::factory()->create();
        $this->wedding->members()->detach($stranger->id);

        $this->actingAs($this->owner, 'sanctum')->postJson('/api/tasks', ['title' => 'X', 'assigned_to' => $stranger->id])
            ->assertUnprocessable()->assertJsonValidationErrors('assigned_to');
    }

    public function test_suggested_checklist_is_dated_from_the_wedding_and_added_once(): void
    {
        Carbon::setTestNow('2026-01-10');
        $this->wedding->update(['event_date' => '2026-12-12']);

        $this->actingAs($this->owner, 'sanctum')->postJson('/api/tasks/suggested')->assertOk()
            ->assertJsonPath('data.added', count(SuggestedTasks::TASKS));
        $this->actingAs($this->owner, 'sanctum')->postJson('/api/tasks/suggested')->assertJsonPath('data.added', 0);

        $this->assertSame('2026-11-21', Task::where('title', 'Give the caterer final numbers')->first()->due_date->toDateString());
        // Already past by today: left undated, not overdue.
        $this->assertNull(Task::where('title', 'Agree on a total budget together')->first()->due_date);
        Carbon::setTestNow();
    }

    public function test_reminders_are_emailed_and_notified_once(): void
    {
        Mail::fake();
        $editor = User::factory()->editor()->create();
        $due = Task::factory()->create(['title' => 'Pay the tent deposit', 'remind_at' => now()->subMinute(), 'assigned_to' => $editor->id]);
        Task::factory()->create(['title' => 'Later', 'remind_at' => now()->addDay()]);
        Task::factory()->create(['title' => 'Done already', 'remind_at' => now()->subMinute(), 'completed_at' => now()]);

        $this->artisan('tasks:send-reminders')->assertSuccessful();
        $this->artisan('tasks:send-reminders')->assertSuccessful();

        Mail::assertSent(TaskReminder::class, 1);
        Mail::assertSent(TaskReminder::class, fn ($mail) => $mail->hasTo($editor->email) && $mail->task->is($due));
        CurrentWedding::set($this->wedding);
        $this->assertSame(1, Notification::where('type', 'TaskReminder')->count());
        $this->assertNotNull($due->fresh()->reminded_at);
    }

    public function test_changing_the_reminder_time_rearms_it(): void
    {
        $task = Task::factory()->create(['remind_at' => now()->subHour(), 'reminded_at' => now()]);

        $this->actingAs($this->owner, 'sanctum')->putJson("/api/tasks/{$task->id}", ['title' => $task->title, 'remind_at' => now()->addDay()->toIso8601String()])->assertOk();
        $this->assertNull($task->fresh()->reminded_at);
    }

    public function test_another_weddings_tasks_are_out_of_reach(): void
    {
        CurrentWedding::set(Wedding::factory()->create());
        $theirs = Task::factory()->create();
        CurrentWedding::set($this->wedding);

        $this->actingAs($this->owner, 'sanctum')->postJson("/api/tasks/{$theirs->id}/toggle")->assertNotFound();
    }
}
