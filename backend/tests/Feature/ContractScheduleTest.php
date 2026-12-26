<?php

namespace Tests\Feature;

use App\Models\BudgetItem;
use App\Models\BudgetPayment;
use App\Models\Conflict;
use App\Models\Contract;
use App\Models\Task;
use App\Models\User;
use App\Models\VendorCredit;
use App\Services\Documents\DocumentReader;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\Fakes\FakeDocumentReader;
use Tests\TestCase;

/**
 * Phase 2 of the v2 plan (docs/naoa-v2-plan.md): contracts set payment
 * schedules and deadlines, clashes between documents are flagged, and money
 * paid before a bill exists is kept as credit.
 *
 * The figures are the six contracts, one invoice and two receipts of a real
 * wedding on 14 November 2026. The reader is faked so no test calls the API.
 */
class ContractScheduleTest extends TestCase
{
    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        $this->wedding->update(['event_date' => '2026-11-14']);
        $this->owner = User::factory()->create();
        $this->app->instance(DocumentReader::class, new FakeDocumentReader([
            'VENUE' => self::contract('Zereniti House', 'venue', [
                'value' => 569000, 'signed' => true, 'event_date' => '2026-11-14',
                'service_start' => '06:00', 'service_end' => '18:00', 'music_off_by' => '19:00',
                'stages' => [
                    self::stage('Deposit', null, 'on_signing', null, amount: 223000),
                    self::stage('Balance', null, 'before_event', 7, amount: 346000),
                    self::stage('Damage deposit', null, 'before_event', 7, amount: 20000, refundable: true),
                ],
                'deadlines' => [['label' => 'Send the final room list', 'due_rule' => 'before_event', 'offset_days' => 14, 'date' => null]],
            ]),
            'DECOR' => self::contract('Wayfarer Events', 'decor', [
                'value' => 802450, 'signed' => true,
                'stages' => [
                    self::stage('Booking deposit', 20, 'on_signing'),
                    self::stage('Second instalment', 60, 'before_event', 30),
                    self::stage('Final instalment', 20, 'before_event', 7),
                ],
            ]),
            'CATERER' => self::contract('Persis Cakes & Caterers', 'catering', [
                'value' => null, 'signed' => true,
                'stages' => [
                    self::stage('Retainer', 30, 'on_signing'),
                    self::stage('Second payment', 30, 'fixed_date', null, date: '2026-05-14'),
                    self::stage('Third payment', 30, 'fixed_date', null, date: '2026-08-14'),
                    self::stage('Final payment', 10, 'on_the_day'),
                ],
                'deadlines' => [
                    ['label' => 'Confirm final guest numbers', 'due_rule' => 'before_event', 'offset_days' => 7, 'date' => null],
                    ['label' => 'Last day to change the menu', 'due_rule' => 'before_event', 'offset_days' => 14, 'date' => null],
                ],
            ]),
            'PHOTO' => self::contract('Jackson Mwangi Photography', 'photography', [
                'value' => 195000, 'signed' => true, 'event_date' => '2026-11-14',
                'stages' => [
                    self::stage('Booking deposit', 15, 'on_signing', null, amount: 29250),
                    self::stage('One month before', 75, 'before_event', 30, amount: 146250),
                    self::stage('On delivery', 10, 'on_delivery', 56, amount: 19500),
                ],
                'deadlines' => [['label' => 'Photos and films due', 'due_rule' => 'after_event', 'offset_days' => 56, 'date' => null]],
            ]),
            'DJ' => self::contract('MIC-TEST Entertainment', 'music', [
                'value' => 130000, 'signed' => true, 'event_date' => '2026-11-14',
                'service_start' => '11:00', 'service_end' => '01:00',
                'stages' => [self::stage('Deposit', 50, 'on_signing'), self::stage('Balance', 50, 'on_the_day')],
            ]),
            'PLANNER' => self::contract('Wayfarer Planning', 'other', [
                'value' => 250000, 'signed' => false,
                'stages' => [
                    self::stage('Booking deposit', 50, 'on_signing'),
                    self::stage('Second payment', 40, 'before_event', 28, of: 'balance'),
                    self::stage('Final balance', 10, 'before_event', 7),
                ],
            ]),
            'DECOR-INVOICE' => [
                'kind' => 'invoice', 'vendor' => ['name' => 'Wayfarer Events'], 'number' => 'INV-002239', 'issued_on' => '2026-05-07',
                'due_on' => '2026-05-31', 'category' => 'decor', 'total' => 802450, 'balance' => 802450,
                'lines' => [['description' => 'Tents, furniture and décor', 'amount' => 802450]],
                'payment_terms' => [
                    self::stage('Deposit', 20, 'on_signing'),
                    self::stage('Balance', 100, 'before_event', 7, of: 'balance'),
                ],
            ],
            'RECEIPT-EARLY' => self::receipt(125000, '2026-02-11', 'UBBFV6JMKF', 'mpesa', unapplied: true),
            'RECEIPT-MAY' => self::receipt(161000, '2026-05-18', 'FTC260518RHJC', 'bank', appliedTo: 'INV-002239'),
        ]));
    }

    private static function stage(string $label, ?float $percent, string $rule, ?int $offset = null, ?float $amount = null, ?string $date = null, bool $refundable = false, string $of = 'total'): array
    {
        return ['label' => $label, 'percent' => $percent, 'percent_of' => $of, 'amount' => $amount, 'due_rule' => $rule, 'offset_days' => $offset, 'date' => $date, 'refundable' => $refundable];
    }

    private static function contract(string $vendor, string $category, array $terms): array
    {
        return ['kind' => 'contract', 'vendor' => ['name' => $vendor], 'category' => $category, 'contract' => $terms];
    }

    private static function receipt(float $amount, string $date, string $reference, string $method, bool $unapplied = false, ?string $appliedTo = null): array
    {
        return ['kind' => 'receipt', 'vendor' => ['name' => 'Wayfarer Events'], 'category' => 'decor', 'payment' => [
            'amount' => $amount, 'paid_on' => $date, 'reference' => $reference, 'method' => $method,
            'applied_to_number' => $appliedTo, 'unapplied' => $unapplied,
        ]];
    }

    private function upload(string $marker): array
    {
        $file = UploadedFile::fake()->createWithContent(strtolower($marker).'.pdf', "%PDF-1.4\n% {$marker}\n%%EOF\n");

        return $this->actingAs($this->owner, 'sanctum')
            ->post('/api/documents', ['files' => [$file]], ['Accept' => 'application/json'])
            ->assertCreated()->json('data.0');
    }

    private function confirm(string $marker, array $body = []): array
    {
        return $this->actingAs($this->owner, 'sanctum')
            ->postJson('/api/documents/'.$this->upload($marker)['id'].'/confirm', $body)->assertOk()->json();
    }

    private function budget(): array
    {
        return $this->actingAs($this->owner, 'sanctum')->getJson('/api/budget')->assertOk()->json('data');
    }

    public function test_a_contract_sets_the_fee_the_stages_and_their_due_dates(): void
    {
        $this->travelTo('2026-03-21');
        $this->confirm('PHOTO');

        $item = BudgetItem::sole();
        $this->assertSame(195000.0, $item->cost);
        $schedule = $this->budget()['items'][0]['schedule'];
        $this->assertSame([29250, 146250, 19500], array_map('intval', array_column($schedule, 'amount')));
        $this->assertSame(['2026-03-21', '2026-10-15', '2027-01-09'], array_column($schedule, 'due_date'));
        $this->assertSame('2026-03-21', $item->due_date->toDateString()); // the next unpaid stage

        $this->assertEqualsCanonicalizing([
            'Pay KES 29,250 to Jackson Mwangi Photography: booking deposit',
            'Pay KES 146,250 to Jackson Mwangi Photography: one month before',
            'Pay KES 19,500 to Jackson Mwangi Photography: on delivery',
            'Photos and films due (Jackson Mwangi Photography)',
        ], Task::pluck('title')->all());
    }

    public function test_payments_fill_the_stages_in_order_and_tick_their_todos(): void
    {
        $this->travelTo('2026-03-21');
        $this->confirm('PHOTO');
        $item = BudgetItem::sole();

        $pay = fn (float $amount) => $this->actingAs($this->owner, 'sanctum')->postJson("/api/budget/items/{$item->id}/payments", [
            'amount' => $amount, 'paid_on' => '2026-03-22', 'method' => 'mpesa',
        ])->assertCreated()->json('data.id');
        $paymentId = $pay(29250);
        $pay(50000);

        $schedule = $this->budget()['items'][0]['schedule'];
        $this->assertSame([true, false, false], array_column($schedule, 'paid'));
        $this->assertSame(96250, (int) $schedule[1]['outstanding']);
        $this->assertNotNull(Task::where('title', 'like', '%booking deposit')->sole()->completed_at);
        $this->assertSame('Pay KES 96,250 to Jackson Mwangi Photography: one month before', Task::where('title', 'like', '%one month before')->sole()->title);
        $this->assertSame('2026-10-15', $item->fresh()->due_date->toDateString());

        // Removing a payment reopens what it had covered.
        $this->actingAs($this->owner, 'sanctum')->deleteJson("/api/budget/payments/{$paymentId}")->assertOk();
        $this->assertSame([true, false, false], array_column($this->budget()['items'][0]['schedule'], 'paid'));
        $this->assertSame('Pay KES 125,500 to Jackson Mwangi Photography: one month before', Task::where('title', 'like', '%one month before')->sole()->title);
    }

    public function test_a_schedule_that_doesnt_add_up_is_flagged_before_and_after_confirming(): void
    {
        $doc = $this->upload('PLANNER');
        $check = collect($doc['extraction']['checks'])->firstWhere('check', 'schedule');
        $this->assertFalse($check['ok']);
        $this->assertSame('The payment stages (50% + 20% + 10%) add up to 80% of the fee, not 100%', $check['message']);

        $this->actingAs($this->owner, 'sanctum')->postJson("/api/documents/{$doc['id']}/confirm")->assertOk();
        $conflict = Conflict::sole();
        $this->assertSame('schedule_total', $conflict->kind);
        $this->assertSame('Wayfarer Planning’s payment stages add up to 80% of the fee', $conflict->title);
        $this->assertFalse(Contract::sole()->signed);
    }

    public function test_a_dj_booked_past_the_venues_music_cut_off_is_flagged(): void
    {
        $this->confirm('VENUE');
        $this->assertSame(0, Conflict::count());
        $this->confirm('DJ');

        $conflict = Conflict::sole();
        $this->assertSame('music_curfew', $conflict->kind);
        $this->assertSame('MIC-TEST Entertainment’s contract runs until 01:00, but Zereniti House’s rules say music must be off by 19:00. Agree the finish time with both before the day.', $conflict->message);
        $this->assertCount(2, $conflict->sources);
        $this->assertCount(1, $this->budget()['conflicts']);

        // The venue's refundable damage deposit is asked for, but isn't part of the fee.
        $this->assertSame(569000.0, BudgetItem::where('category', 'venue')->sole()->cost);
        $this->assertTrue(Task::where('title', 'Pay the refundable damage deposit of KES 20,000 to Zereniti House (you get this back)')->exists());
        $this->assertSame('2026-10-31', Task::where('title', 'Send the final room list (Zereniti House)')->sole()->due_date->toDateString());
    }

    public function test_an_invoice_whose_terms_differ_from_the_contract_is_flagged_and_stays_dismissed(): void
    {
        $this->confirm('DECOR');
        $this->confirm('DECOR-INVOICE');

        $conflict = Conflict::sole();
        $this->assertSame('invoice_vs_contract', $conflict->kind);
        $this->assertSame('The contract schedule is 20% on booking, then 60% 30 days before, then 20% 7 days before; the invoice’s terms say 20% on booking, then 80% 7 days before. Your reminders follow the contract.', $conflict->message);
        // The contract's schedule, not a single balance to-do, drives the reminders.
        $this->assertSame(3, Task::whereNotNull('payment_stage_id')->count());
        $this->assertFalse(Task::where('title', 'like', 'Pay the balance%')->exists());

        $this->actingAs($this->owner, 'sanctum')->postJson("/api/budget/conflicts/{$conflict->id}/dismiss")->assertOk();
        $this->confirm('PHOTO'); // detection runs again
        $this->assertSame('dismissed', $conflict->fresh()->status);
        $this->assertSame([], $this->budget()['conflicts']);
    }

    public function test_money_paid_before_the_invoice_is_kept_as_credit_then_applied(): void
    {
        $early = $this->upload('RECEIPT-EARLY');
        $this->assertSame('credit', $early['extraction']['matches']['payment']['action']);
        $response = $this->actingAs($this->owner, 'sanctum')->postJson("/api/documents/{$early['id']}/confirm")->assertOk()->json();
        $this->assertSame('Kept as credit with the vendor', $response['message']);
        $this->assertSame(125000.0, VendorCredit::sole()->amount);
        $this->assertSame(0, BudgetPayment::count());
        $this->assertCount(1, $this->budget()['credits']);

        $invoice = $this->upload('DECOR-INVOICE');
        $this->assertSame(125000, (int) $invoice['extraction']['matches']['credit']['amount']);
        $this->actingAs($this->owner, 'sanctum')->postJson("/api/documents/{$invoice['id']}/confirm", ['apply_credit' => true])->assertOk();

        $item = BudgetItem::sole();
        $this->assertSame(677450.0, $item->balance);
        $this->assertSame('credit', BudgetPayment::sole()->source);
        $this->assertNotNull(VendorCredit::sole()->applied_at);
        $this->assertSame('Pay the balance of KES 677,450 to Wayfarer Events', Task::sole()->title);

        // A later receipt against the invoice is a payment; the same receipt again is a duplicate.
        $may = $this->upload('RECEIPT-MAY');
        $this->assertSame('payment', $may['extraction']['matches']['payment']['action']);
        $this->actingAs($this->owner, 'sanctum')->postJson("/api/documents/{$may['id']}/confirm")->assertOk();
        $this->assertSame(516450.0, $item->fresh()->balance);
        $this->assertSame('Pay the balance of KES 516,450 to Wayfarer Events', Task::sole()->title);

        $this->app->make(DocumentReader::class)->results['RECEIPT-AGAIN'] = self::receipt(161000, '2026-05-18', 'FTC260518RHJC', 'bank');
        $again = $this->upload('RECEIPT-AGAIN');
        $this->assertSame('duplicate', $again['extraction']['matches']['payment']['action']);
        $this->actingAs($this->owner, 'sanctum')->postJson("/api/documents/{$again['id']}/confirm")->assertOk();
        $this->assertSame(2, BudgetPayment::count());
    }

    public function test_a_credit_can_be_applied_to_a_budget_line_later(): void
    {
        $this->confirm('RECEIPT-EARLY');
        $this->confirm('DECOR');
        $item = BudgetItem::sole();
        $credit = VendorCredit::sole();

        $this->actingAs($this->owner, 'sanctum')->postJson("/api/budget/credits/{$credit->id}/apply", ['budget_item_id' => $item->id])->assertOk();
        $this->assertSame(125000.0, $item->fresh()->paid);
        // 125,000 doesn't quite cover the 20% booking deposit of 160,490.
        $this->assertSame('Pay KES 35,490 to Wayfarer Events: booking deposit', Task::where('title', 'like', '%booking deposit')->sole()->title);
        $this->actingAs($this->owner, 'sanctum')->postJson("/api/budget/credits/{$credit->id}/apply", ['budget_item_id' => $item->id])->assertStatus(422);
    }

    public function test_a_contract_without_a_fee_follows_the_lines_cost(): void
    {
        $this->travelTo('2026-02-14');
        $this->confirm('CATERER');
        $this->assertSame('Pay 30% to Persis Cakes & Caterers: retainer', Task::where('title', 'like', '%retainer')->sole()->title);
        $this->assertSame('2026-11-07', Task::where('title', 'Confirm final guest numbers (Persis Cakes & Caterers)')->sole()->due_date->toDateString());
        $this->assertSame('2026-10-31', Task::where('title', 'Last day to change the menu (Persis Cakes & Caterers)')->sole()->due_date->toDateString());

        // Once the price is known, the shares become amounts.
        $item = BudgetItem::sole();
        $this->actingAs($this->owner, 'sanctum')->putJson("/api/budget/items/{$item->id}", ['name' => $item->name, 'category' => 'catering', 'estimated' => 400000])->assertOk();
        $this->assertSame([120000, 120000, 120000, 40000], array_map('intval', array_column($this->budget()['items'][0]['schedule'], 'amount')));
    }

    public function test_dates_follow_the_wedding_when_it_moves(): void
    {
        $this->confirm('DJ');
        $this->confirm('CATERER');
        $this->wedding->update(['event_date' => '2026-12-05']);

        $this->assertSame('2026-12-05', Task::where('title', 'like', 'Pay KES 65,000 to MIC-TEST Entertainment: balance')->sole()->due_date->toDateString());
        $this->assertSame('2026-11-28', Task::where('title', 'like', 'Confirm final guest numbers%')->sole()->due_date->toDateString());
        // Fixed dates stay where the contract put them.
        $this->assertSame('2026-08-14', Task::where('title', 'like', '%third payment')->sole()->due_date->toDateString());
    }

    public function test_a_contract_typed_in_by_hand_is_kept_in_full(): void
    {
        $this->app->instance(DocumentReader::class, new \App\Services\Documents\UnavailableDocumentReader);
        $doc = $this->upload('ANY');
        $this->actingAs($this->owner, 'sanctum')->postJson("/api/documents/{$doc['id']}/confirm", [
            'fields' => self::contract('MIC-TEST Entertainment', 'music', [
                'value' => 130000, 'signed' => true, 'service_end' => '01:00',
                'stages' => [self::stage('Deposit', 50, 'on_signing'), self::stage('Balance', 50, 'on_the_day')],
                'deadlines' => [],
            ]),
        ])->assertOk();

        $contract = Contract::sole();
        $this->assertTrue($contract->signed);
        $this->assertSame('01:00', $contract->hhmm('service_end'));
        $this->assertSame([65000.0, 65000.0], $contract->stages->pluck('amount')->all());
        $this->assertSame('music', BudgetItem::sole()->category);
    }

    public function test_a_newer_contract_replaces_the_old_one_and_its_open_todos(): void
    {
        $this->confirm('DJ');
        $this->app->make(DocumentReader::class)->results['DJ2'] = self::contract('MIC-TEST Entertainment', 'music', [
            'value' => 140000, 'signed' => true, 'service_start' => '11:00', 'service_end' => '19:00',
            'stages' => [self::stage('Full payment', 100, 'on_the_day')],
        ]);
        $doc = $this->upload('DJ2');
        $this->assertSame('replace', $doc['extraction']['matches']['contract']['action']);
        $this->actingAs($this->owner, 'sanctum')->postJson("/api/documents/{$doc['id']}/confirm")->assertOk();

        $this->assertSame(1, Contract::count());
        $this->assertSame(1, BudgetItem::count());
        $this->assertSame(['Pay KES 140,000 to MIC-TEST Entertainment: full payment'], Task::pluck('title')->all());
    }
}
