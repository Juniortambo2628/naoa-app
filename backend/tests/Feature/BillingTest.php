<?php

namespace Tests\Feature;

use App\Billing\Plans;
use App\Mail\PaymentReceipt;
use App\Models\Account;
use App\Models\Guest;
use App\Models\Payment;
use App\Models\User;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/**
 * The Phase 3 gate: test payments activate plans, and plan limits hold.
 * Paystack itself is faked: its two calls and its signed webhook.
 */
class BillingTest extends TestCase
{
    private User $owner;

    private Account $account;

    protected function setUp(): void
    {
        parent::setUp();
        config([
            'naoa.billing.enabled' => true,
            'naoa.paystack.secret_key' => 'sk_test_secret',
            'app.frontend_url' => 'https://naoa.example',
        ]);
        $this->owner = User::factory()->create(['email' => 'amina@example.com']);
        $this->account = $this->wedding->account;
        $this->account->members()->attach($this->owner->id, ['role' => 'owner']);
        Mail::fake();
    }

    private function fakePaystack(array $verify = []): void
    {
        Http::fake([
            'api.paystack.co/transaction/initialize' => Http::response(['status' => true, 'data' => ['authorization_url' => 'https://checkout.paystack.com/abc']]),
            'api.paystack.co/transaction/verify/*' => fn ($request) => Http::response(['status' => true, 'data' => $verify + [
                'status' => 'success', 'amount' => 990000, 'currency' => 'KES', 'channel' => 'mobile_money',
                'paid_at' => now()->toISOString(), 'reference' => basename($request->url()),
            ]]),
        ]);
    }

    private function checkout(string $plan = 'couple'): Payment
    {
        $this->actingAs($this->owner, 'sanctum')->withHeader('X-Wedding', '')
            ->postJson('/api/billing/checkout', ['plan' => $plan])
            ->assertOk()->assertJsonPath('data.authorization_url', 'https://checkout.paystack.com/abc');

        return Payment::latest('id')->first();
    }

    public function test_paying_through_checkout_activates_the_plan_and_sends_a_receipt(): void
    {
        $this->fakePaystack();
        $payment = $this->checkout();

        $this->assertSame(990000, $payment->amount);
        Http::assertSent(fn ($r) => str_ends_with($r->url(), '/transaction/initialize')
            && $r['amount'] === 990000 && $r['currency'] === 'KES' && $r['email'] === 'amina@example.com'
            && $r['callback_url'] === 'https://naoa.example/billing' && $r->hasHeader('Authorization', 'Bearer sk_test_secret'));

        $this->actingAs($this->owner, 'sanctum')->withHeader('X-Wedding', '')
            ->getJson('/api/billing/verify?reference='.$payment->reference)
            ->assertOk()->assertJsonPath('data.status', 'success')->assertJsonPath('data.channel', 'mobile_money');

        $this->assertSame('couple', Plans::current($this->account->fresh()));
        Mail::assertSent(PaymentReceipt::class, fn ($mail) => $mail->hasTo('amina@example.com'));

        // Coming back again changes nothing.
        $this->actingAs($this->owner, 'sanctum')->withHeader('X-Wedding', '')
            ->getJson('/api/billing/verify?reference='.$payment->reference)->assertOk();
        Mail::assertSentCount(1);
    }

    public function test_the_signed_webhook_activates_once_and_unsigned_ones_are_refused(): void
    {
        $this->fakePaystack();
        $payment = $this->checkout();
        $body = json_encode(['event' => 'charge.success', 'data' => [
            'reference' => $payment->reference, 'status' => 'success', 'amount' => 990000, 'currency' => 'KES', 'channel' => 'card',
        ]]);
        $post = fn (string $signature) => $this->call('POST', '/api/paystack/webhook', [], [], [], [
            'CONTENT_TYPE' => 'application/json', 'HTTP_X_PAYSTACK_SIGNATURE' => $signature, 'HTTP_ACCEPT' => 'application/json',
        ], $body);

        $post('forged')->assertUnauthorized();
        $this->assertSame('pending', $payment->fresh()->status);

        $post(hash_hmac('sha512', $body, 'sk_test_secret'))->assertOk();
        $post(hash_hmac('sha512', $body, 'sk_test_secret'))->assertOk();

        $this->assertSame('success', $payment->fresh()->status);
        $this->assertSame('couple', $this->account->fresh()->plan);
        Mail::assertSentCount(1);
    }

    public function test_a_payment_of_the_wrong_amount_activates_nothing(): void
    {
        $this->fakePaystack(['amount' => 100]);
        $payment = $this->checkout();

        $this->actingAs($this->owner, 'sanctum')->withHeader('X-Wedding', '')
            ->getJson('/api/billing/verify?reference='.$payment->reference)
            ->assertOk()->assertJsonPath('data.status', 'failed');

        $this->assertSame('free', Plans::current($this->account->fresh()));
    }

    public function test_monthly_plans_add_a_month_and_fall_back_to_free_when_they_run_out(): void
    {
        $this->account->update(['type' => 'planner']);
        $this->fakePaystack(['amount' => 490000]);
        $payment = $this->checkout('planner');
        $this->actingAs($this->owner, 'sanctum')->withHeader('X-Wedding', '')
            ->getJson('/api/billing/verify?reference='.$payment->reference)->assertOk();

        $account = $this->account->fresh();
        $this->assertSame('planner', Plans::current($account));
        // A month on, without overflowing (31 October → 30 November, not 1 December).
        $this->assertTrue($account->plan_expires_at->between(now()->addMonthNoOverflow()->subMinute(), now()->addMonthNoOverflow()->addMinute()));

        $this->travel(32)->days();
        $this->assertSame('free', Plans::current($account->fresh()));
    }

    public function test_plans_are_only_sold_to_their_kind_of_account_and_only_by_its_owner(): void
    {
        $this->fakePaystack();
        $this->actingAs($this->owner, 'sanctum')->withHeader('X-Wedding', '')
            ->postJson('/api/billing/checkout', ['plan' => 'planner'])->assertUnprocessable();
        $this->actingAs($this->owner, 'sanctum')->withHeader('X-Wedding', '')
            ->postJson('/api/billing/checkout', ['plan' => 'free'])->assertUnprocessable();

        $editor = User::factory()->editor()->create();
        $this->actingAs($editor, 'sanctum')->withHeader('X-Wedding', '')
            ->postJson('/api/billing/checkout', ['plan' => 'couple'])->assertForbidden();
    }

    public function test_the_free_plan_limits_guests_and_collaborators_but_not_plus_ones(): void
    {
        config(['naoa.billing.plans.free.limits' => ['guests' => 2, 'collaborators' => 2, 'weddings' => 1]]);
        $main = Guest::factory()->create();
        Guest::factory()->create();

        $this->actingAs($this->owner, 'sanctum')->postJson('/api/guests', ['name' => 'One too many'])
            ->assertUnprocessable()->assertJsonPath('reason', 'plan_limit')->assertJsonPath('limit', 'guests');
        Guest::factory()->create(['parent_guest_id' => $main->id]); // a plus-one is fine

        // The owner is one of two collaborators already allowed.
        User::factory()->editor()->create();
        $this->actingAs($this->owner, 'sanctum')
            ->postJson('/api/collaborators/invite', ['name' => 'Aunt Mei', 'email' => 'mei@example.com'])
            ->assertUnprocessable()->assertJsonPath('limit', 'collaborators');

        // Paying lifts them.
        $this->account->update(['plan' => 'couple']);
        $this->actingAs($this->owner, 'sanctum')->postJson('/api/guests', ['name' => 'Now fine'])->assertCreated();
    }

    public function test_billing_off_means_the_trial_with_its_limits(): void
    {
        config(['naoa.billing.enabled' => false, 'naoa.billing.trial_limits.guests' => 1]);

        $this->assertSame(Plans::TRIAL, Plans::current($this->account));
        $this->getJson('/api/plans')->assertOk()->assertJsonPath('data.trial.guests', 1);
        $this->actingAs($this->owner, 'sanctum')->postJson('/api/guests', ['name' => 'Fine'])->assertCreated();
        $this->actingAs($this->owner, 'sanctum')->postJson('/api/guests', ['name' => 'One too many'])
            ->assertUnprocessable()->assertJsonPath('limit', 'guests')
            ->assertJsonPath('message', 'The Naoa trial includes up to 1 guests. Contact the Naoa team for full access.');

        // A plan given by hand in the console lifts the trial; the free plan doesn't.
        $this->account->update(['plan' => 'free']);
        $this->assertSame(Plans::TRIAL, Plans::current($this->account));
        $this->account->update(['plan' => 'couple']);
        $this->assertSame('couple', Plans::current($this->account));
        $this->actingAs($this->owner, 'sanctum')->postJson('/api/guests', ['name' => 'Now fine'])->assertCreated();

        // Nothing can be bought while billing is off.
        $this->actingAs($this->owner, 'sanctum')->withHeader('X-Wedding', '')
            ->postJson('/api/billing/checkout', ['plan' => 'couple'])->assertUnprocessable();
    }

    public function test_the_billing_page_shows_plan_usage_and_receipts(): void
    {
        $this->fakePaystack();
        Guest::factory()->count(3)->create();
        $payment = $this->checkout();
        $this->actingAs($this->owner, 'sanctum')->withHeader('X-Wedding', '')->getJson('/api/billing/verify?reference='.$payment->reference);

        $data = $this->actingAs($this->owner, 'sanctum')->withHeader('X-Wedding', '')->getJson('/api/billing')->assertOk()->json('data');

        $this->assertSame('couple', $data['plan']['id']);
        $this->assertSame(500, $data['limits']['guests']);
        $this->assertSame(3, $data['usage']['per_wedding'][0]['guests']);
        $this->assertSame(9900, $data['receipts'][0]['amount']);
        $this->assertArrayNotHasKey('gateway_response', $data['receipts'][0]);

        $this->withHeader('X-Wedding', '')->getJson('/api/plans')->assertOk()
            ->assertJsonPath('data.billing_enabled', true)->assertJsonPath('data.plans.1.id', 'couple');
    }
}
