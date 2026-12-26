<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Check flight statuses every 30 minutes
Schedule::command('flights:check-status')->everyThirtyMinutes();

// Nightly database backup (keeps the last 14); needs the cPanel cron for schedule:run.
// --offsite also copies it to BACKUP_OFFSITE_DISK / BACKUP_OFFSITE_EMAIL (config/backups.php).
Schedule::command('backups:create --label=scheduled --keep=14 --offsite')->dailyAt('02:15');

// Weekly proof that the newest backup actually restores (into a throwaway
// in-memory database; the real database is never touched).
Schedule::command('backups:verify')->weeklyOn(0, '03:00')->withoutOverlapping();

// Without a long-running queue worker (shared hosting), the scheduler drains
// queued jobs once a minute. On the VPS a PM2 worker does it, so this is off
// there (QUEUE_VIA_SCHEDULER=false).
Schedule::command('queue:work --stop-when-empty --max-time=50 --tries=3')
    ->everyMinute()
    ->withoutOverlapping()
    ->when(fn () => config('queue.default') !== 'sync' && config('naoa.queue_via_scheduler'));

// To-do reminders (email + dashboard notification), checked every five minutes.
Schedule::command('tasks:send-reminders')->everyFiveMinutes()->withoutOverlapping();

// Reminders to RSVP that guests asked for, by email or on WhatsApp (App\Support\RsvpReminder), at ten in the morning in Kenya.
Schedule::command('rsvps:remind')->dailyAt('10:00')->timezone(\App\Support\RsvpReminder::TIMEZONE)->withoutOverlapping();

// Version history older than Revision::KEEP_DAYS is pruned nightly.
Schedule::command('model:prune', ['--model' => [\App\Models\Revision::class]])->dailyAt('03:30');

// Privacy (plan §4.11): warn owners, clear guest data 30 days after the last
// event, delete financial records after 6 years; then the kit finishes
// requests to delete someone's data that reached their deadline.
Schedule::command('naoa:retention')->dailyAt('03:45')->withoutOverlapping();
Schedule::command('okjt:retention')->dailyAt('03:55')->withoutOverlapping();

// A heartbeat, so naoa:preflight can tell the scheduler is running.
Schedule::call(fn () => Cache::forever(\App\Console\Commands\Preflight::HEARTBEAT_KEY, now()->toIso8601String()))
    ->everyMinute()
    ->name('naoa-heartbeat');
