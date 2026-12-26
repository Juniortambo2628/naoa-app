<?php

namespace App\Console\Commands;

use App\Mail\TaskReminder;
use App\Models\Task;
use App\Models\User;
use App\Models\Wedding;
use App\Tenancy\CurrentWedding;
use App\Traits\AdminNotifiable;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

/**
 * Sends the to-do reminders that are due: an email to the person the task is
 * assigned to (or the wedding's owners), and a note in the dashboard's
 * notifications. Each task is reminded once per reminder time.
 */
class SendTaskReminders extends Command
{
    use AdminNotifiable;

    protected $signature = 'tasks:send-reminders';

    protected $description = 'Email and notify to-do reminders that are due';

    public function handle(): int
    {
        $sent = 0;
        $tasks = Task::withoutGlobalScope('wedding')->dueForReminder()->with('assignee')->get()->groupBy('wedding_id');

        foreach ($tasks as $weddingId => $group) {
            $wedding = Wedding::find($weddingId);
            if (! $wedding || ! $wedding->isActive()) {
                continue;
            }
            CurrentWedding::set($wedding);
            $owners = $wedding->members()->wherePivot('role', User::ROLE_OWNER)->get();

            foreach ($group as $task) {
                $to = $task->assignee ? collect([$task->assignee]) : $owners;
                try {
                    foreach ($to->pluck('email')->filter()->unique() as $email) {
                        Mail::to($email)->send(new TaskReminder($task, $wedding, $wedding->url().'/admin/dashboard/tasks'));
                    }
                } catch (\Throwable $e) {
                    Log::warning("Task reminder {$task->id} could not be emailed: {$e->getMessage()}");
                }
                $this->notifyAdmin('TaskReminder', 'Reminder: '.$task->title,
                    $task->due_date ? 'Due '.$task->due_date->format('j M Y').'.' : 'From your to-do list.', 'task', ['task_id' => $task->id]);
                $task->forceFill(['reminded_at' => now()])->saveQuietly();
                $sent++;
            }
        }
        CurrentWedding::set(null);
        $this->info("Sent {$sent} reminder(s).");

        return self::SUCCESS;
    }
}
