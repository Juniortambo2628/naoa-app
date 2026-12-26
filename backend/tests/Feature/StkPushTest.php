<?php

namespace Tests\Feature;

use App\Models\Account;
use App\Models\BudgetItem;
use App\Models\BudgetPayment;
use App\Models\Contract;
use App\Models\Storefront;
use App\Models\Task;
use App\Models\User;
use App\Models\Vendor;
use App\Services\Documents\ScheduleSync;
use Illuminate\Http\Client\Request as HttpRequest;
use Illuminate\Support\Facades\Http;
use Okjt\Kit\Payments\Mpesa\DarajaGateway;
use Okjt\Kit\Payments\Mpesa\FakeMpesaGateway;
use Okjt\Kit\Payments\Mpesa\MpesaGateway;
use Okjt\Kit\Payments\Mpesa\MpesaPayment;
use Okjt\Kit\Payments\Mpesa\Shortcode;
use Tests\TestCase;

/**
 * Phase 7 groundwork (plan §4.5, payment Level 1). GATED: the switch is off
 * by default, and these tests turn it on only to prove what it would do.
 * Money always goes into the vendor's own shortcode; Naoa only starts the
 * prompt and records M-Pesa's confirmation. The vendor and people are made up.
 */
class StkPushTest extends TestCase
{
    private User $owner;

    private BudgetItem $item;

    private Storefront $storefront;

    private FakeMpesaGateway $fake;

    protected function setUp(): void
    {
        parent::setUp();
        $this->owner = User::factory()->create();
        $this->wedding->update(['event_date' => now()->addMonths(4)->toDateString()]);

        $account = Account::create(['name' => 'Amani Gardens', 'type' => Account::TYPE_VENDOR]);
        $this->storefront = Storefront::create([
            'account_id' => $account->id, 'slug' => 'amani-gardens', 'status' => 'published', 'trading_name' => 'Amani Gardens',
            'stk_shortcode' => '522533', 'stk_shortcode_type' => 'paybill', 'stk_passkey' => 'test-passkey', 'stk_status' => 'live', 'stk_live_at' => now(),
        ]);
        $vendor = Vendor::create(['name' => 'Amani Gardens']);
        $vendor->forceFill(['storefront_id' => $this->storefront->id])->save();
        $this->item = BudgetItem::factory()->create(['category' => 'venue', 'name' => 'Venue', 'estimated' => 100000, 'actual' => 100000]);
        $this->item->forceFill(['vendor_id' => $vendor->id])->save();

        config(['okjt.mpesa.consumer_key' => 'key', 'okjt.mpesa.consumer_secret' => 'secret']);
        $this->app->instance(MpesaGateway::class, $this->fake = new FakeMpesaGateway);
    }

    private function switchOn(): void
    {
        config(['okjt.switches.mpesa.default' => true]);
    }

    private function token(MpesaPayment $p): string
    {
        return \DB::table('okjt_mpesa_payments')->where('id', $p->id)->value('callback_token');
    }

    private function callbackFor(MpesaPayment $r, int $code, array $metadata = []): array
    {
        return ['Body' => ['stkCallback' => array_filter([
            'MerchantRequestID' => $r->merchant_request_id, 'CheckoutRequestID' => $r->checkout_request_id, 'ResultCode' => $code,
            'ResultDesc' => $code === 0 ? 'The service request is processed successfully.' : 'Request cancelled by user',
            'CallbackMetadata' => $metadata ? ['Item' => collect($metadata)->map(fn ($v, $k) => ['Name' => $k, 'Value' => $v])->values()->all()] : null,
        ], fn ($v) => $v !== null)]];
    }

    public function test_it_is_off_by_default_and_every_endpoint_is_gone(): void
    {
        $this->assertFalse(\Okjt\Kit\Switches\Switches::on('mpesa'));
        $this->assertFalse($this->storefront->takesStkPush());
        $this->actingAs($this->owner, 'sanctum')->postJson("/api/budget/{$this->item->id}/stk-push", ['phone' => '0712345678', 'amount' => 30000])->assertNotFound();
        // Safaricom's callback is still answered (a prompt sent before the switch went off may have moved money), and records nothing unknown.
        $this->withHeaders(['X-Wedding' => ''])->postJson('/api/daraja/stk-callback/anything', [])->assertOk()->assertJsonPath('ResultCode', 0);
        $this->assertSame([], $this->fake->pushes);
        $this->assertSame(0, MpesaPayment::count());
    }

    public function test_a_prompt_pays_the_vendors_own_shortcode_and_the_confirmation_is_recorded_once(): void
    {
        $this->switchOn();
        $res = $this->actingAs($this->owner, 'sanctum')->postJson("/api/budget/{$this->item->id}/stk-push", ['phone' => '0712 345 678', 'amount' => 30000])
            ->assertCreated()->json('data');
        $this->assertSame('pending', $res['status']);
        $this->assertSame('254712345678', $res['phone']);

        // The prompt goes into the vendor's shortcode, never Naoa's, with a per-request callback token.
        $this->assertSame(['522533', 'test-passkey', 'paybill'], [$this->fake->pushes[0]['to']->number, $this->fake->pushes[0]['to']->passkey, $this->fake->pushes[0]['to']->type]);
        $this->assertSame(['NAOA'.$this->item->id, 'Wedding'], [$this->fake->pushes[0]['reference'], $this->fake->pushes[0]['description']]);
        $request = MpesaPayment::sole();
        $this->assertStringEndsWith('/api/daraja/stk-callback/'.$this->token($request), $this->fake->pushes[0]['callback_url']);
        $this->assertSame(48, strlen($this->token($request)));
        $this->assertSame(['storefront:'.$this->storefront->id, $this->wedding->id], [$request->payee, (int) $request->workspace_id]);

        // Safaricom confirms: an ordinary payment with source "api" and the M-Pesa receipt.
        $payload = $this->callbackFor($request, 0, ['Amount' => 30000, 'MpesaReceiptNumber' => 'TKA1B2C3D4', 'TransactionDate' => (int) now('Africa/Nairobi')->format('YmdHis'), 'PhoneNumber' => 254712345678]);
        $this->withHeaders(['X-Wedding' => ''])->postJson("/api/daraja/stk-callback/{$this->token($request)}", $payload)
            ->assertOk()->assertJsonPath('ResultCode', 0);
        $payment = BudgetPayment::sole();
        $this->assertSame('api', $payment->source);
        $this->assertSame('TKA1B2C3D4', $payment->reference);
        $this->assertEquals(30000, $payment->amount);
        $this->assertSame($this->wedding->id, $payment->wedding_id);
        $this->assertSame('paid', $request->fresh()->status);
        $this->assertSame($payment->id, $request->fresh()->meta['budget_payment_id']);
        $this->assertEquals(70000, $this->item->fresh('payments')->balance);

        // The same callback again records nothing more.
        $this->withHeaders(['X-Wedding' => ''])->postJson("/api/daraja/stk-callback/{$this->token($request)}", $payload)->assertOk();
        $this->assertSame(1, BudgetPayment::count());

        $this->actingAs($this->owner, 'sanctum')->withHeader('X-Wedding', $this->wedding->slug)->getJson("/api/stk-requests/{$request->id}")
            ->assertOk()->assertJsonPath('data.mpesa_receipt', 'TKA1B2C3D4');
    }

    public function test_a_paid_prompt_ticks_off_its_payment_stage(): void
    {
        $this->switchOn();
        $contract = Contract::create(['vendor_id' => $this->item->vendor_id, 'budget_item_id' => $this->item->id, 'value' => 100000, 'currency' => 'KES', 'signed' => true]);
        $stage = $contract->stages()->create(['budget_item_id' => $this->item->id, 'label' => 'Deposit', 'percent' => 30, 'amount' => 30000, 'due_rule' => 'on_signing', 'due_date' => now()->toDateString(), 'refundable' => false, 'order' => 0]);
        app(ScheduleSync::class)->sync($this->item->fresh());
        $this->assertNull(Task::where('payment_stage_id', $stage->id)->value('completed_at'));

        $this->actingAs($this->owner, 'sanctum')->postJson("/api/budget/{$this->item->id}/stk-push", ['phone' => '254712345678', 'amount' => 30000, 'payment_stage_id' => $stage->id])->assertCreated();
        $request = MpesaPayment::sole();
        $this->withHeaders(['X-Wedding' => ''])->postJson("/api/daraja/stk-callback/{$this->token($request)}", $this->callbackFor($request, 0, ['Amount' => 30000, 'MpesaReceiptNumber' => 'TKA9']))->assertOk();

        $this->assertNotNull(Task::where('payment_stage_id', $stage->id)->value('completed_at'));
    }

    public function test_cancelled_timed_out_and_foreign_callbacks_record_no_payment(): void
    {
        $this->switchOn();
        $start = fn () => $this->actingAs($this->owner, 'sanctum')->withHeader('X-Wedding', $this->wedding->slug)->postJson("/api/budget/{$this->item->id}/stk-push", ['phone' => '0712345678', 'amount' => 5000]);

        $start()->assertCreated();
        $first = MpesaPayment::sole();
        // A second prompt while the first is still waiting is refused.
        $start()->assertStatus(429);
        // Someone posting with the wrong token, or the right token but another checkout id, changes nothing.
        $this->withHeaders(['X-Wedding' => ''])->postJson('/api/daraja/stk-callback/not-a-token', $this->callbackFor($first, 0, ['Amount' => 5000]))->assertOk();
        $forged = $this->callbackFor($first, 0, ['Amount' => 5000]);
        $forged['Body']['stkCallback']['CheckoutRequestID'] = 'ws_CO_other';
        $this->withHeaders(['X-Wedding' => ''])->postJson("/api/daraja/stk-callback/{$this->token($first)}", $forged)->assertOk();
        $this->assertSame('pending', $first->fresh()->status);

        $this->withHeaders(['X-Wedding' => ''])->postJson("/api/daraja/stk-callback/{$this->token($first)}", $this->callbackFor($first, 1032))->assertOk();
        $this->assertSame('cancelled', $first->fresh()->status);

        // Once cancelled, a new prompt can go; a timeout is recorded as such.
        $start()->assertCreated();
        $second = MpesaPayment::latest('id')->first();
        $this->withHeaders(['X-Wedding' => ''])->postJson("/api/daraja/stk-callback/{$this->token($second)}", $this->callbackFor($second, 1037))->assertOk();
        $this->assertSame('timed_out', $second->fresh()->status);
        $this->assertSame(0, BudgetPayment::count());
    }

    public function test_only_live_shortcodes_within_the_balance_and_kenyan_numbers(): void
    {
        $this->switchOn();
        $post = fn (array $body) => $this->actingAs($this->owner, 'sanctum')->withHeader('X-Wedding', $this->wedding->slug)->postJson("/api/budget/{$this->item->id}/stk-push", $body);

        $post(['phone' => '0712345678', 'amount' => 100001])->assertUnprocessable();
        $post(['phone' => '020 123 4567', 'amount' => 1000])->assertUnprocessable();

        $this->storefront->update(['stk_status' => 'requested']);
        $post(['phone' => '0712345678', 'amount' => 1000])->assertUnprocessable();
        $this->assertSame([], $this->fake->pushes);

        // A viewer can't start a payment.
        $viewer = User::factory()->create(['role' => 'viewer']);
        $this->storefront->update(['stk_status' => 'live']);
        $this->actingAs($viewer, 'sanctum')->postJson("/api/budget/{$this->item->id}/stk-push", ['phone' => '0712345678', 'amount' => 1000])->assertForbidden();
    }

    public function test_vendors_give_their_shortcode_and_staff_mark_it_live(): void
    {
        $this->switchOn();
        $vendorUser = User::factory()->create();
        $this->storefront->account->members()->attach($vendorUser->id, ['role' => 'owner']);
        $this->storefront->update(['stk_status' => 'none', 'stk_shortcode' => null, 'stk_passkey' => null]);

        $this->actingAs($vendorUser, 'sanctum')->withHeaders(['X-Wedding' => ''])->putJson('/api/my-storefront/stk-shortcode', ['shortcode' => '174379', 'type' => 'till', 'passkey' => 'secret-passkey'])
            ->assertOk()->assertJsonPath('data.stk_status', 'requested')->assertJsonMissingPath('data.stk_passkey');
        $fresh = $this->storefront->fresh();
        $this->assertSame('secret-passkey', $fresh->stk_passkey);
        $this->assertNotSame('secret-passkey', \DB::table('storefronts')->where('id', $fresh->id)->value('stk_passkey'), 'the passkey is encrypted at rest');
        $this->assertArrayNotHasKey('stk_passkey', $fresh->toArray());

        $staff = User::factory()->create(['is_superadmin' => true]);
        $this->actingAs($staff, 'sanctum')->withHeaders(['X-Wedding' => ''])->postJson("/api/console/storefronts/{$fresh->id}/stk-status", ['status' => 'live'])->assertOk();
        $this->assertTrue($fresh->fresh()->takesStkPush());
    }

    public function test_the_budget_says_which_lines_can_be_paid_by_prompt_only_while_switched_on(): void
    {
        $budget = fn () => $this->actingAs($this->owner, 'sanctum')->withHeader('X-Wedding', $this->wedding->slug)->getJson('/api/budget')->assertOk()->json('data');
        $off = $budget();
        $this->assertFalse($off['stk_push']);
        $this->assertFalse(collect($off['items'])->firstWhere('id', $this->item->id)['can_stk_push']);

        $this->switchOn();
        $on = $budget();
        $this->assertTrue($on['stk_push']);
        $this->assertTrue(collect($on['items'])->firstWhere('id', $this->item->id)['can_stk_push']);
        $this->assertArrayNotHasKey('vendor_record', collect($on['items'])->firstWhere('id', $this->item->id));

        $staff = User::factory()->create(['is_superadmin' => true]);
        $this->storefront->update(['stk_status' => 'requested']);
        $queue = $this->actingAs($staff, 'sanctum')->withHeaders(['X-Wedding' => ''])->getJson('/api/console/storefronts?stk=requested')->assertOk()->json('data');
        $this->assertSame(['amani-gardens'], array_column($queue, 'slug'));
        $this->assertSame('522533', $queue[0]['stk']['shortcode']);
        $this->assertArrayNotHasKey('passkey', $queue[0]['stk']);
    }

    public function test_the_daraja_request_is_signed_with_the_shortcodes_own_passkey(): void
    {
        Http::fake([
            '*/oauth/v1/generate*' => Http::response(['access_token' => 'tok', 'expires_in' => '3599']),
            '*/mpesa/stkpush/v1/processrequest' => Http::response(['MerchantRequestID' => 'MR-9', 'CheckoutRequestID' => 'ws_CO_9', 'ResponseCode' => '0', 'ResponseDescription' => 'Success']),
        ]);
        $this->travelTo(now('Africa/Nairobi')->setTime(14, 30, 5));
        $ids = app(DarajaGateway::class)->push(new Shortcode('174379', 'pk', 'till'), '254712345678', 5000, 'NAOA42', 'Wedding', 'https://naoa.test/api/daraja/stk-callback/abc');

        $this->assertSame(['merchant_request_id' => 'MR-9', 'checkout_request_id' => 'ws_CO_9'], $ids);
        Http::assertSent(function (HttpRequest $r) {
            if (! str_ends_with($r->url(), '/mpesa/stkpush/v1/processrequest')) {
                return false;
            }
            $ts = $r['Timestamp'];

            return str_starts_with($r->url(), 'https://sandbox.safaricom.co.ke/')
                && $r->hasHeader('Authorization', 'Bearer tok')
                && $r['Password'] === base64_encode('174379pk'.$ts)
                && $r['TransactionType'] === 'CustomerBuyGoodsOnline'
                && $r['PartyB'] === '174379' && $r['PhoneNumber'] === '254712345678' && $r['Amount'] === 5000
                && $r['CallBackURL'] === 'https://naoa.test/api/daraja/stk-callback/abc';
        });
    }

    public function test_m_pesas_payment_time_is_kept_in_nairobi_time(): void
    {
        $this->switchOn();
        $this->actingAs($this->owner, 'sanctum')->postJson("/api/budget/{$this->item->id}/stk-push", ['phone' => '0712345678', 'amount' => 1000])->assertCreated();
        $request = MpesaPayment::sole();
        // 00:30 on 2 March in Nairobi is 21:30 on 1 March UTC: the payment is dated 2 March, as the payer saw it.
        $this->withHeaders(['X-Wedding' => ''])->postJson("/api/daraja/stk-callback/{$this->token($request)}", $this->callbackFor($request, 0, ['Amount' => 1000, 'MpesaReceiptNumber' => 'TKT1', 'TransactionDate' => 20270302003000]))->assertOk();

        $this->assertSame('2027-03-01 21:30:00', $request->fresh()->paid_at->utc()->format('Y-m-d H:i:s'));
        $this->assertSame('2027-03-02', BudgetPayment::sole()->paid_on->toDateString());
    }

    public function test_prompts_made_before_the_kit_are_copied_into_its_table(): void
    {
        $migration = require database_path('migrations/2026_11_29_000001_move_stk_requests_to_the_kit.php');
        $migration->down();
        $payment = $this->item->payments()->create(['amount' => 30000, 'paid_on' => '2026-11-20', 'method' => 'mpesa', 'reference' => 'TKA1B2C3D4']);
        \DB::table('stk_requests')->insert([
            'wedding_id' => $this->wedding->id, 'budget_item_id' => $this->item->id, 'payment_stage_id' => null, 'storefront_id' => $this->storefront->id,
            'requested_by' => $this->owner->id, 'phone' => '254712345678', 'amount' => 30000, 'account_reference' => 'NAOA'.$this->item->id,
            'callback_token' => str_repeat('a', 48), 'merchant_request_id' => 'MR-1', 'checkout_request_id' => 'ws_CO_1', 'status' => 'succeeded',
            'result_code' => 0, 'result_desc' => 'Paid', 'mpesa_receipt' => 'TKA1B2C3D4', 'paid_at' => '2026-11-20 10:00:00', 'budget_payment_id' => $payment->id,
            'callback' => json_encode(['PhoneNumber' => 254712345678]), 'created_at' => now(), 'updated_at' => now(),
        ]);

        $migration->up();

        $this->assertFalse(\Illuminate\Support\Facades\Schema::hasTable('stk_requests'));
        $copied = MpesaPayment::sole();
        $this->assertSame(['paid', 'storefront:'.$this->storefront->id, $this->item->id, str_repeat('a', 48), $payment->id],
            [$copied->status, $copied->payee, (int) $copied->payable_id, $this->token($copied), $copied->meta['budget_payment_id']]);
        $this->assertInstanceOf(BudgetItem::class, $copied->payable);
    }
}
