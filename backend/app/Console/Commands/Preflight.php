<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Services\BackupService;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Okjt\Kit\Billing\PaystackService;
use Throwable;

/**
 * Is this server ready for customers? Run on the VPS after a deploy (and
 * before switching the holding page off). Each check is OK, WARN (works, but
 * look at it) or FAIL (something customers would hit); any FAIL exits 1.
 */
class Preflight extends Command
{
    public const HEARTBEAT_KEY = 'naoa:scheduler-heartbeat';

    protected $signature = 'naoa:preflight
        {--mail= : Also send a test email to this address}
        {--offline : Skip checks that call out (the site\'s own /up, Paystack)}';

    protected $description = 'Check the server is ready for launch: app key, database, storage, mail, queue, scheduler, HTTPS, payments';

    /** @var array<int, array{0: string, 1: string, 2: string}> */
    private array $results = [];

    public function handle(BackupService $backups, PaystackService $paystack): int
    {
        $this->results = [];
        // One broken part shouldn't hide the rest: a check that throws is a FAIL row.
        $this->guard('App', fn () => $this->app());
        $databaseUp = $this->guard('Database', fn () => $this->database());
        $this->guard('Storage', fn () => $this->storage());
        $this->guard('Mail', fn () => $this->mail());
        if ($databaseUp) {
            $this->guard('Queue', fn () => $this->queueAndScheduler());
        }
        $this->guard('Backups', fn () => $this->backups($backups));
        $this->guard('Payments', fn () => $this->payments($paystack));
        if (! $this->option('offline')) {
            $this->guard('Site reachable', fn () => $this->reachable());
        }

        $this->table(['', 'Check', 'Details'], array_map(fn ($r) => [match ($r[0]) {
            'ok' => '<info>OK</info>',
            'warn' => '<comment>WARN</comment>',
            default => '<error>FAIL</error>',
        }, $r[1], $r[2]], $this->results));

        $fails = count(array_filter($this->results, fn ($r) => $r[0] === 'fail'));
        $warns = count(array_filter($this->results, fn ($r) => $r[0] === 'warn'));
        if ($fails) {
            $this->error("{$fails} check(s) failed, {$warns} warning(s).");

            return self::FAILURE;
        }
        $this->info($warns ? "Ready, with {$warns} warning(s) to look at." : 'Ready.');

        return self::SUCCESS;
    }

    private function app(): void
    {
        $production = app()->environment('production');

        $this->result(config('app.key') ? 'ok' : 'fail', 'App key', config('app.key') ? 'set' : 'APP_KEY is empty: php artisan key:generate --show, then add it to PROD_ENV');
        $this->result($production ? 'ok' : 'warn', 'Environment', 'APP_ENV='.app()->environment().($production ? '' : ' (set production once HTTPS is on)'));
        if (config('app.debug')) {
            $this->result($production ? 'fail' : 'warn', 'Debug mode', 'APP_DEBUG=true shows error details to visitors; set it to false');
        } else {
            $this->result('ok', 'Debug mode', 'off');
        }

        $https = Str::startsWith((string) config('app.url'), 'https://');
        $this->result($https ? 'ok' : ($production ? 'fail' : 'warn'), 'App URL', config('app.url').($https ? '' : ' (should be https://)'));

        $this->result(config('naoa.holding_page') ? 'warn' : 'ok', 'Holding page', config('naoa.holding_page')
            ? 'on: visitors see "coming soon" (NAOA_HOLDING_PAGE=false to launch)'
            : 'off: the site is open');
    }

    private function database(): bool
    {
        try {
            DB::connection()->getPdo();
            DB::select('select 1');
        } catch (Throwable $e) {
            $this->result('fail', 'Database', 'cannot connect: '.Str::limit($e->getMessage(), 160));

            return false;
        }
        $this->result('ok', 'Database', DB::connection()->getDriverName().' '.DB::connection()->getDatabaseName());

        $ran = DB::table('migrations')->pluck('migration')->all();
        $pending = collect(app('migrator')->getMigrationFiles(array_merge([database_path('migrations')], app('migrator')->paths())))
            ->keys()->diff($ran)->values();
        $this->result($pending->isEmpty() ? 'ok' : 'fail', 'Migrations', $pending->isEmpty()
            ? count($ran).' ran, none pending'
            : $pending->count().' pending: php artisan migrate --force');

        $admins = User::where('is_superadmin', true)->count();
        $this->result($admins ? 'ok' : 'warn', 'Staff account', $admins
            ? "{$admins} superadmin(s)"
            : 'none yet: run AdminUserSeeder (DEPLOYMENT.md step 4)');

        return true;
    }

    private function storage(): void
    {
        $notWritable = array_filter([
            storage_path('logs'),
            storage_path('framework/cache'),
            storage_path('framework/sessions'),
            storage_path('framework/views'),
            storage_path('app/public'),
            base_path('bootstrap/cache'),
        ], fn ($dir) => ! is_dir($dir) || ! is_writable($dir));
        $this->result($notWritable ? 'fail' : 'ok', 'Storage', $notWritable
            ? 'not writable: '.implode(', ', array_map(fn ($d) => Str::after($d, base_path().'/'), $notWritable))
            : 'writable');

        $link = public_path('storage');
        $linked = is_link($link) && realpath($link) === realpath(storage_path('app/public'));
        $this->result($linked ? 'ok' : 'fail', 'Uploads link', $linked
            ? 'public/storage -> storage/app/public'
            : 'public/storage is missing or points elsewhere: photos won\'t show (the deploy kit links it; locally: php artisan storage:link)');
    }

    private function mail(): void
    {
        $mailer = (string) config('mail.default');
        $from = (string) config('mail.from.address');
        $sends = ! in_array($mailer, ['log', 'array'], true);
        $this->result($sends ? 'ok' : 'warn', 'Mail', $sends
            ? "mailer {$mailer}, from {$from}"
            : "MAIL_MAILER={$mailer}: emails (invitations, receipts, sign-in links) are not sent");
        if (! $from || Str::endsWith($from, '@example.com')) {
            $this->result('warn', 'Mail sender', 'MAIL_FROM_ADDRESS is not set to a real address');
        }

        if ($to = $this->option('mail')) {
            try {
                Mail::raw('This is a test from naoa:preflight. If you can read it, Naoa can send email.', function ($message) use ($to) {
                    $message->to($to)->subject('Naoa test email');
                });
                $this->result('ok', 'Test email', "sent to {$to}: check it arrived (and not in spam)");
            } catch (Throwable $e) {
                $this->result('fail', 'Test email', 'could not send: '.Str::limit($e->getMessage(), 120));
            }
        }
    }

    private function queueAndScheduler(): void
    {
        $connection = (string) config('queue.default');
        if ($connection === 'database') {
            $stuck = DB::table('jobs')->where('available_at', '<', now()->subMinutes(5)->getTimestamp())->count();
            $this->result($stuck ? 'fail' : 'ok', 'Queue', $stuck
                ? "{$stuck} job(s) waiting over 5 minutes: is the queue worker running? (pm2 status: naoa-queue)"
                : 'database queue, nothing waiting');
        } else {
            $this->result($connection === 'sync' ? 'warn' : 'ok', 'Queue', "connection {$connection}".($connection === 'sync' ? ': jobs run during requests' : ''));
        }

        $failed = DB::table('failed_jobs')->where('failed_at', '>', now()->subDay())->count();
        if ($failed) {
            $this->result('warn', 'Failed jobs', "{$failed} in the last 24 hours: php artisan queue:failed");
        }

        $beat = Cache::get(self::HEARTBEAT_KEY);
        if (! $beat) {
            $this->result('warn', 'Scheduler', 'no heartbeat yet: it appears within a minute of the scheduler starting (pm2 status: naoa-scheduler)');
        } else {
            $age = Carbon::parse($beat)->diffInMinutes(now());
            $this->result($age <= 5 ? 'ok' : 'fail', 'Scheduler', $age <= 5
                ? 'running (last beat '.Carbon::parse($beat)->diffForHumans().')'
                : 'stopped: last beat '.Carbon::parse($beat)->diffForHumans().' (pm2 status: naoa-scheduler)');
        }
    }

    private function backups(BackupService $backups): void
    {
        $latest = $backups->list()[0] ?? null;
        $fresh = $latest && Carbon::parse($latest['created_at'])->gt(now()->subDays(2));
        $this->result($fresh ? 'ok' : 'warn', 'Backups', $latest
            ? 'newest '.$latest['name'].' ('.Carbon::parse($latest['created_at'])->diffForHumans().')'
            : 'none yet: the first runs tonight at 02:15, or now with php artisan backups:create --label=manual');
    }

    private function payments(PaystackService $paystack): void
    {
        $secret = (string) config('naoa.paystack.secret_key');
        $public = (string) config('naoa.paystack.public_key');

        if (! config('naoa.billing.enabled')) {
            $this->result('ok', 'Payments', 'billing off: everyone is on the trial limits (NAOA_BILLING_ENABLED)');
            if ($secret === '') {
                return;
            }
        } elseif ($secret === '' || $public === '') {
            $this->result('fail', 'Payments', 'billing is on but PAYSTACK_SECRET_KEY / PAYSTACK_PUBLIC_KEY are missing');

            return;
        }

        $live = Str::startsWith($secret, 'sk_live_');
        $mismatch = Str::startsWith($public, $live ? 'pk_test_' : 'pk_live_');
        if ($mismatch) {
            $this->result('fail', 'Paystack keys', 'the secret and public keys are from different modes (test vs live)');

            return;
        }
        $this->result($live || ! config('naoa.billing.enabled') ? 'ok' : 'warn', 'Paystack keys', $live
            ? 'live keys'
            : 'test keys: payments are not real'.(app()->environment('production') ? ' (switch to live keys to take money)' : ''));

        if (! $this->option('offline')) {
            try {
                $paystack->checkKey();
                $this->result('ok', 'Paystack', 'secret key accepted');
            } catch (Throwable $e) {
                $this->result('fail', 'Paystack', Str::limit($e->getMessage(), 120));
            }
        }
    }

    private function reachable(): void
    {
        $url = rtrim((string) config('app.url'), '/').'/up';
        try {
            $response = Http::timeout(10)->get($url);
            $this->result($response->successful() ? 'ok' : 'fail', 'Site reachable', "{$url} returned {$response->status()}");
        } catch (Throwable $e) {
            $this->result('warn', 'Site reachable', "{$url} could not be reached (before DNS points here this is expected): ".Str::limit($e->getMessage(), 80));
        }
    }

    /** Runs one group of checks; returns false if it threw (and records why). */
    private function guard(string $check, callable $run): bool
    {
        try {
            return $run() !== false;
        } catch (Throwable $e) {
            $this->result('fail', $check, 'check crashed: '.Str::limit($e->getMessage(), 160));

            return false;
        }
    }

    private function result(string $status, string $check, string $details): void
    {
        $this->results[] = [$status, $check, $details];
    }
}
