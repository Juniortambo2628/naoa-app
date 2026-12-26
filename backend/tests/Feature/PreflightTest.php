<?php

namespace Tests\Feature;

use App\Console\Commands\Preflight;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/** naoa:preflight: the launch checklist run on the VPS after a deploy. */
class PreflightTest extends TestCase
{
    /** @return array{0: int, 1: string} exit code and output */
    private function preflight(array $options = []): array
    {
        $code = Artisan::call('naoa:preflight', $options + ['--offline' => true]);

        return [$code, Artisan::output()];
    }

    private function assertRow(string $output, string $status, string $check): void
    {
        $this->assertMatchesRegularExpression('/\|\s*'.$status.'\s*\|\s*'.preg_quote($check, '/').'\s*\|/', $output);
    }

    public function test_it_reports_every_check_and_the_database_state(): void
    {
        [, $out] = $this->preflight();

        foreach (['App key', 'Environment', 'Debug mode', 'App URL', 'Holding page', 'Database', 'Migrations', 'Storage', 'Uploads link', 'Mail', 'Queue', 'Scheduler', 'Backups', 'Payments'] as $check) {
            $this->assertStringContainsString($check, $out);
        }
        $this->assertRow($out, 'OK', 'Migrations');
    }

    public function test_jobs_waiting_too_long_mean_the_worker_is_down(): void
    {
        config(['queue.default' => 'database']);
        DB::table('jobs')->insert(['queue' => 'default', 'payload' => '{}', 'attempts' => 0, 'available_at' => now()->subMinutes(10)->getTimestamp(), 'created_at' => now()->subMinutes(10)->getTimestamp()]);

        [$code, $out] = $this->preflight();

        $this->assertSame(1, $code);
        $this->assertRow($out, 'FAIL', 'Queue');
    }

    public function test_the_scheduler_heartbeat_shows_whether_it_runs(): void
    {
        [, $out] = $this->preflight();
        $this->assertRow($out, 'WARN', 'Scheduler'); // never beaten yet

        Cache::forever(Preflight::HEARTBEAT_KEY, now()->subMinute()->toIso8601String());
        [, $out] = $this->preflight();
        $this->assertRow($out, 'OK', 'Scheduler');

        Cache::forever(Preflight::HEARTBEAT_KEY, now()->subHour()->toIso8601String());
        [$code, $out] = $this->preflight();
        $this->assertRow($out, 'FAIL', 'Scheduler');
        $this->assertSame(1, $code);
    }

    public function test_the_scheduler_writes_the_heartbeat(): void
    {
        Artisan::call('schedule:run');

        $this->assertNotNull(Cache::get(Preflight::HEARTBEAT_KEY));
    }

    public function test_debug_mode_fails_in_production(): void
    {
        config(['app.debug' => true]);
        $this->app['env'] = 'production';

        [$code, $out] = $this->preflight();

        $this->assertRow($out, 'FAIL', 'Debug mode');
        $this->assertSame(1, $code);
    }

    public function test_billing_needs_matching_paystack_keys_that_paystack_accepts(): void
    {
        config(['naoa.billing.enabled' => true, 'naoa.paystack.secret_key' => null, 'naoa.paystack.public_key' => null]);
        [$code, $out] = $this->preflight();
        $this->assertRow($out, 'FAIL', 'Payments');
        $this->assertSame(1, $code);

        config(['naoa.paystack.secret_key' => 'sk_live_abc', 'naoa.paystack.public_key' => 'pk_test_abc']);
        [, $out] = $this->preflight();
        $this->assertRow($out, 'FAIL', 'Paystack keys');

        config(['naoa.paystack.secret_key' => 'sk_test_abc', 'naoa.paystack.public_key' => 'pk_test_abc', 'naoa.paystack.base_url' => 'https://paystack.test']);
        Http::fake(['paystack.test/*' => Http::sequence()
            ->push(['status' => false, 'message' => 'Invalid key'], 401)
            ->push(['status' => true, 'data' => []])]);
        [, $out] = $this->preflight(['--offline' => false]);
        $this->assertRow($out, 'FAIL', 'Paystack');
        $this->assertStringContainsString('Invalid key', $out);

        [, $out] = $this->preflight(['--offline' => false]);
        $this->assertRow($out, 'OK', 'Paystack');
        $this->assertRow($out, 'WARN', 'Paystack keys'); // test keys take no real money
    }

    public function test_a_test_email_can_be_sent(): void
    {
        config(['mail.default' => 'array']);

        [, $out] = $this->preflight(['--mail' => 'you@example.com']);

        $this->assertRow($out, 'OK', 'Test email');
        $this->assertCount(1, app('mailer')->getSymfonyTransport()->messages());
    }
}
