<?php

namespace Tests\Feature;

use App\Mail\BookingAgreement;
use App\Models\Account;
use App\Models\Booking;
use App\Models\BudgetItem;
use App\Models\Conflict;
use App\Models\Contract;
use App\Models\Event;
use App\Models\Guest;
use App\Models\Storefront;
use App\Models\Task;
use App\Models\TermsAcceptance;
use App\Models\User;
use App\Models\Vendor;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/**
 * Phase 6 of the v2 plan, "done when": booking a storefront shows its terms
 * for accept or decline, records the acceptance (exact version, who, when)
 * and emails a PDF copy to both sides at once; a booked venue's house rules
 * raise constraints on the plan. The venue and people are made up; the rules
 * follow the sample venue rate card (two gardens, refundable deposit,
 * compulsory security, music off by 10pm).
 */
class StorefrontBookingTest extends TestCase
{
    private User $couple;

    private User $vendorUser;

    private Storefront $venue;

    private Event $reception;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        Storage::fake('local');
        $this->couple = User::factory()->create(['name' => 'Amina Odhiambo', 'email' => 'amina@example.com']);
        $this->wedding->update(['event_date' => now()->addMonths(6)->toDateString(), 'name' => 'Amina & Brian']);
        $this->reception = Event::factory()->create(['name' => 'Reception', 'event_date' => now()->addMonths(6)->toDateString(), 'is_main' => true, 'visibility' => 'public']);

        $this->vendorUser = User::factory()->create(['email' => 'owner@amanigardens.test']);
        $account = Account::create(['name' => 'Amani Gardens', 'type' => Account::TYPE_VENDOR]);
        $account->members()->attach($this->vendorUser->id, ['role' => 'owner']);
        $this->venue = Storefront::create([
            'account_id' => $account->id, 'slug' => 'amani-gardens', 'status' => 'published', 'published_at' => now(),
            'legal_name' => 'Amani Gardens Limited', 'trading_name' => 'Amani Gardens', 'business_type' => 'company',
            'kra_pin' => 'P051234567X', 'brs_number' => 'PVT-AB12CD3', 'phone' => '0722000111', 'email' => 'hello@amanigardens.test',
            'county' => 'Kiambu', 'town' => 'Limuru', 'description' => 'Gardens for weddings.', 'is_venue' => true,
            'complaints_channel' => 'Email complaints@amanigardens.test; we reply within 2 working days.',
            'payment_methods' => [['method' => 'mpesa_paybill', 'number' => '522522', 'account' => 'AMANI-0042']],
        ]);
        $this->venue->services()->create([
            'category' => 'venue', 'name' => 'Garden wedding', 'price_type' => 'from', 'price' => 250000,
            'inclusions' => ['Garden hire', 'Tables and chairs'], 'extras' => [['label' => 'Overtime', 'price' => 15000, 'unit' => 'per_hour']],
        ]);
        $this->venue->spaces()->create(['name' => 'Main Garden', 'setting' => 'outdoor', 'capacity' => ['seated' => 300, 'cocktail' => 400], 'fee' => 250000,
            'mandatory_extras' => [['label' => 'Security', 'price' => 12000]]]);
        $this->venue->spaces()->create(['name' => 'Terrace', 'setting' => 'covered', 'capacity' => ['seated' => 80], 'fee' => 90000]);
        $this->venue->terms()->create([
            'version' => 1,
            'payment_stages' => [
                ['label' => 'Booking deposit', 'percent' => 30, 'due_rule' => 'on_signing', 'offset_days' => null, 'refundable' => false],
                ['label' => 'Balance', 'percent' => 70, 'due_rule' => 'before_event', 'offset_days' => 30, 'refundable' => false],
                ['label' => 'Damage deposit', 'percent' => 0, 'due_rule' => 'before_event', 'offset_days' => 7, 'refundable' => true],
            ],
            'refundable_deposit' => 20000,
            'refund_note' => 'The booking deposit is non-refundable; the damage deposit is refunded within 7 days.',
            'cancellation_by_client' => [['days_before' => 90, 'refund_percent' => 50], ['days_before' => 30, 'refund_percent' => 0]],
            'cancellation_by_vendor' => 'Full refund within 7 days.',
            'postponement' => 'One free change of date 60 days before.',
            'delivery_time' => 'On the event day',
            'late_delivery' => '10% of the hire fee back per hour of delay.',
            'guest_count' => ['minimum' => 100, 'tolerance_percent' => 10],
            'overtime' => ['rate_per_hour' => 15000],
            'house_rules' => ['hire_from' => '10:00', 'hire_until' => '23:00', 'music_off_by' => '22:00', 'setup_from' => 'day_before',
                'breakdown_by' => '23:30', 'breakdown_penalty' => 10000, 'caterer_insurance' => true, 'no_plastic_walkways' => true],
        ]);
    }

    private function book(array $body = [])
    {
        $terms = $this->venue->currentTerms()->first();

        return $this->actingAs($this->couple, 'sanctum')->postJson('/api/bookings/storefront/amani-gardens', $body + [
            'terms_id' => $terms->id, 'accept' => true,
            'service_id' => $this->venue->services()->first()->id,
            'space_id' => $this->venue->spaces()->where('name', 'Main Garden')->first()->id,
            'event_id' => $this->reception->id, 'guests' => 250,
            'delivery_date' => $this->reception->event_date->toDateString(),
        ]);
    }

    public function test_accepting_the_terms_books_the_venue_records_the_acceptance_and_sends_the_pdf_to_both_sides(): void
    {
        $booking = $this->book()->assertCreated()->json('data');
        $this->assertSame('accepted', $booking['status']);
        $this->assertEquals(262000, $booking['price'], 'space fee plus the compulsory security');
        $this->assertSame(1, $booking['terms_version']);

        // The acceptance: exact version, who, when, a copy of the wording, and the PDF sent to both sides.
        $acceptance = TermsAcceptance::sole();
        $this->assertSame('accepted', $acceptance->decision);
        $this->assertSame($this->couple->id, $acceptance->user_id);
        $this->assertSame($this->venue->currentTerms->id, $acceptance->storefront_terms_id);
        $this->assertSame('One free change of date 60 days before.', $acceptance->terms_snapshot['terms']['postponement']);
        $this->assertSame('Amani Gardens Limited', $acceptance->terms_snapshot['storefront']['legal_name']);
        $this->assertNotNull($acceptance->ip);
        $this->assertEqualsCanonicalizing(['amina@example.com', 'hello@amanigardens.test'], $acceptance->emailed_to);
        $this->assertNotNull($acceptance->emailed_at);
        Storage::disk('local')->assertExists($acceptance->pdf_path);
        $this->assertStringStartsWith('%PDF', Storage::disk('local')->get($acceptance->pdf_path));
        Mail::assertSent(BookingAgreement::class, fn ($m) => $m->hasTo('amina@example.com') && ! $m->forVendor && count($m->attachments()) === 1);
        Mail::assertSent(BookingAgreement::class, fn ($m) => $m->hasTo('hello@amanigardens.test') && $m->forVendor);

        // Into the wedding: an address-book vendor linked to the storefront (with its paybill for payment matching),
        // a budget line, and a contract whose stages follow the terms.
        $vendor = Vendor::sole();
        $this->assertSame($this->venue->id, $vendor->storefront_id);
        $this->assertSame('AMANI-0042', $vendor->payment_methods[0]['account']);
        $item = BudgetItem::sole();
        $this->assertSame('venue', $item->category);
        $this->assertEquals(262000, $item->actual);
        $contract = Contract::with('stages')->sole();
        $this->assertSame('22:00', $contract->hhmm('music_off_by'));
        $this->assertSame(['10:00', '23:00'], [$contract->hhmm('service_start'), $contract->hhmm('service_end')]);
        $this->assertEquals([78600, 183400, 20000], $contract->stages->pluck('amount')->all());
        $this->assertSame(now()->toDateString(), $contract->stages[0]->due_date->toDateString());
        $this->assertSame($this->reception->event_date->copy()->subDays(30)->toDateString(), $contract->stages[1]->due_date->toDateString());

        // House rules that need action become to-dos that follow the wedding date.
        $titles = Task::pluck('title')->all();
        $this->assertContains('Send Amani Gardens your caterer’s insurance certificate', $titles);
        $this->assertContains('Agree set-up times with Amani Gardens (set-up can start the day before, not earlier)', $titles);
        $this->assertContains('Tell your décor vendor: Amani Gardens doesn’t allow plastic walkways', $titles);
        $this->assertContains('Give Amani Gardens your final guest numbers (minimum 100)', $titles);
        $this->assertTrue(collect($titles)->contains(fn ($t) => str_starts_with($t, 'Pay KES 78,600 to Amani Gardens')));

        // The couple can download the same agreement.
        $this->actingAs($this->couple, 'sanctum')->get("/api/bookings/{$booking['id']}/agreement")->assertOk()->assertHeader('Content-Type', 'application/pdf');
    }

    public function test_terms_that_changed_since_they_were_shown_must_be_read_again(): void
    {
        $shown = $this->venue->currentTerms()->first();
        TermsAcceptance::create(['storefront_id' => $this->venue->id, 'storefront_terms_id' => $shown->id, 'decision' => 'accepted', 'terms_snapshot' => []]);
        $this->venue->terms()->create(['version' => 2] + collect($shown->toArray())->only($shown->getFillable())->except('version')->all());

        $this->book(['terms_id' => $shown->id])->assertStatus(409);
        $this->assertSame(0, Booking::count());

        // Accept needs an explicit yes, and a delivery date.
        $this->book(['accept' => false])->assertUnprocessable()->assertJsonValidationErrors('accept');
        $this->book(['delivery_date' => null])->assertUnprocessable()->assertJsonValidationErrors('delivery_date');
    }

    public function test_declining_is_recorded_and_books_nothing(): void
    {
        $terms = $this->venue->currentTerms()->first();
        $this->actingAs($this->couple, 'sanctum')->postJson('/api/bookings/storefront/amani-gardens/decline', ['terms_id' => $terms->id])->assertOk();

        $this->assertSame('declined', TermsAcceptance::sole()->decision);
        $this->assertSame(0, Booking::count());
        $this->assertSame(0, BudgetItem::count());
        Mail::assertNothingSent();
    }

    public function test_venue_rules_raise_constraints_on_the_plan(): void
    {
        $this->book(['guests' => 75, 'space_id' => $this->venue->spaces()->where('name', 'Terrace')->first()->id])->assertCreated();
        $owner = $this->couple;
        $slot = fn (array $b) => $this->actingAs($owner, 'sanctum')->postJson("/api/run-sheet/events/{$this->reception->id}/slots", $b)->assertCreated();

        // A DJ booked past the venue's music cut-off (the contract check from Phase 2, now fed by the venue's terms).
        $dj = Vendor::create(['name' => 'Beats by Kim']);
        $djLine = BudgetItem::factory()->create(['category' => 'music', 'name' => 'DJ']);
        $djLine->forceFill(['vendor_id' => $dj->id])->save();
        $slot(['title' => 'Dance floor opens', 'start_time' => '21:00', 'end_time' => '23:00', 'vendor_id' => $dj->id]);
        // Outside the venue's hours, and breakdown after its deadline.
        $slot(['title' => 'Décor set-up', 'start_time' => '07:00', 'end_time' => '10:30', 'kind' => 'setup']);
        $slot(['title' => 'Tent comes down', 'start_time' => '23:00', 'end_time' => '00:30', 'kind' => 'breakdown']);

        $kinds = Conflict::where('status', 'open')->pluck('kind')->all();
        $this->assertContains('run_sheet_curfew', $kinds);
        $this->assertContains('venue_hours', $kinds);
        $this->assertContains('venue_breakdown', $kinds);
        $this->assertContains('booking_minimum', $kinds, '75 guests is below the venue’s minimum of 100');
        $this->assertNotContains('venue_capacity', $kinds);

        // More confirmed guests than the Terrace holds.
        $this->wedding->account->update(['plan' => 'couple', 'plan_expires_at' => now()->addYear()]);
        Guest::factory()->count(85)->create(['rsvp_status' => 'confirmed']);
        $this->actingAs($owner, 'sanctum')->postJson("/api/run-sheet/events/{$this->reception->id}/slots", ['title' => 'Speeches', 'start_time' => '16:00'])->assertCreated();
        $capacity = Conflict::where('kind', 'venue_capacity')->first();
        $this->assertNotNull($capacity, 'confirmed guests over the space’s capacity');
        $this->assertStringContainsString('Terrace at Amani Gardens holds at most 80', $capacity->message);

        // The clashes show on the run-sheet for the reception.
        $sheet = $this->actingAs($owner, 'sanctum')->getJson('/api/run-sheet')->assertOk()->json('data.events.0.conflicts');
        $this->assertContains('venue_breakdown', array_column($sheet, 'kind'));

        // A cancelled booking's rules stop applying.
        $booking = Booking::sole();
        $refund = $this->actingAs($owner, 'sanctum')->postJson("/api/bookings/{$booking->id}/cancel", ['reason' => 'Changed venue'])->assertOk()->json('data.refund');
        $this->assertEquals(50, $refund['refund_percent'], 'more than 90 days out: the 50% tier');
        app(\App\Services\Documents\ConflictDetector::class)->run();
        $this->assertSame(0, Conflict::whereIn('kind', ['venue_hours', 'venue_breakdown', 'venue_capacity', 'booking_minimum'])->count());
    }

    public function test_the_vendor_sees_its_bookings_and_confirms_or_declines(): void
    {
        $id = $this->book()->assertCreated()->json('data.id');
        $as = fn () => $this->actingAs($this->vendorUser, 'sanctum')->withHeaders(['X-Wedding' => '']);

        $list = $as()->getJson('/api/my-storefront/bookings')->assertOk()->json('data');
        $this->assertCount(1, $list);
        $this->assertSame('Amina Odhiambo', $list[0]['client']['name']);
        $this->assertSame('Main Garden', $list[0]['space']);
        $as()->get("/api/my-storefront/bookings/{$id}/agreement")->assertOk()->assertHeader('Content-Type', 'application/pdf');

        $after = $as()->postJson("/api/my-storefront/bookings/{$id}/respond", ['decision' => 'confirm', 'note' => 'See you on the day!'])->assertOk()->json('data');
        $this->assertSame('confirmed', $after[0]['status']);
        $as()->postJson("/api/my-storefront/bookings/{$id}/respond", ['decision' => 'decline'])->assertUnprocessable();
        $this->assertSame('See you on the day!', $this->actingAs($this->couple, 'sanctum')->withHeader('X-Wedding', $this->wedding->slug)->getJson('/api/bookings')->json('data.0.vendor_note'));

        // Another vendor can't see or answer it.
        $other = User::factory()->create();
        $acc = Account::create(['name' => 'Other', 'type' => Account::TYPE_VENDOR]);
        $acc->members()->attach($other->id, ['role' => 'owner']);
        $this->actingAs($other, 'sanctum')->withHeaders(['X-Wedding' => ''])->getJson('/api/my-storefront/bookings')->assertOk()->assertJsonCount(0, 'data');
        $this->actingAs($other, 'sanctum')->withHeaders(['X-Wedding' => ''])->postJson("/api/my-storefront/bookings/{$id}/respond", ['decision' => 'decline'])->assertNotFound();
    }

    public function test_a_viewer_cannot_book(): void
    {
        $viewer = User::factory()->create(['role' => 'viewer']);
        $terms = $this->venue->currentTerms()->first();
        $this->actingAs($viewer, 'sanctum')->postJson('/api/bookings/storefront/amani-gardens', ['terms_id' => $terms->id, 'accept' => true, 'delivery_date' => '2027-01-01'])->assertForbidden();
    }
}
