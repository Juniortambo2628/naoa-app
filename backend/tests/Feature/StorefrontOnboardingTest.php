<?php

namespace Tests\Feature;

use App\Models\Account;
use App\Models\Storefront;
use App\Models\StorefrontTerms;
use App\Models\User;
use App\Services\Storefronts\KraPinChecker;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\Fakes\FakeKraPinChecker;
use Tests\TestCase;

/**
 * Phase 6 of the v2 plan: a vendor signs up, works through the onboarding
 * stepper (each step saved as they go), passes the checks Naoa can run and
 * publishes only once every required storefront field is filled (§4.6).
 * Businesses and people are made up.
 */
class StorefrontOnboardingTest extends TestCase
{
    private User $vendor;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
        Storage::fake('local');
        $this->app->instance(KraPinChecker::class, new FakeKraPinChecker(['P051234567X' => 'AMANI GARDENS LIMITED']));

        $this->vendor = User::factory()->create(['email' => 'hello@amanigardens.test']);
        $account = Account::create(['name' => 'Amani Gardens', 'type' => Account::TYPE_VENDOR]);
        $account->members()->attach($this->vendor->id, ['role' => 'owner']);
    }

    private function save(string $step, array $body)
    {
        return $this->actingAs($this->vendor, 'sanctum')->withHeaders(['X-Wedding' => ''])->putJson("/api/my-storefront/{$step}", $body);
    }

    private function send(string $path, array $body = [])
    {
        return $this->actingAs($this->vendor, 'sanctum')->withHeaders(['X-Wedding' => ''])->postJson("/api/my-storefront/{$path}", $body);
    }

    /** Every step of a complete venue storefront, in the order the stepper saves them. */
    private function completeOnboarding(): array
    {
        $this->save('business', [
            'legal_name' => 'Amani Gardens Limited', 'trading_name' => 'Amani Gardens', 'business_type' => 'company',
            'kra_pin' => 'p051234567x', 'brs_number' => 'PVT-AB12CD3', 'phone' => '0722 000 111',
            'email' => 'hello@amanigardens.test', 'county' => 'Kiambu', 'town' => 'Limuru',
            'description' => 'Two gardens and a covered terrace for weddings of up to 400.', 'is_venue' => true,
        ])->assertOk();
        $this->send('check-pin')->assertOk();
        $this->actingAs($this->vendor, 'sanctum')->withHeaders(['X-Wedding' => ''])
            ->post('/api/my-storefront/cr12', ['file' => UploadedFile::fake()->create('cr12.pdf', 120, 'application/pdf')])->assertOk();

        $this->save('services', ['services' => [[
            'category' => 'venue', 'name' => 'Garden wedding', 'price_type' => 'from', 'price' => 250000, 'price_includes_tax' => true,
            'inclusions' => ['Garden hire 10:00–22:00', 'Tables and chairs for 300', 'Bridal suite on the day'],
            'extras' => [['label' => 'Overtime', 'price' => 15000, 'unit' => 'per_hour'], ['label' => 'Set-up day', 'price' => 40000, 'unit' => 'per_day']],
        ]]])->assertOk();

        $this->save('terms', [
            'payment_stages' => [
                ['label' => 'Booking deposit', 'percent' => 30, 'due_rule' => 'on_signing'],
                ['label' => 'Balance', 'percent' => 70, 'due_rule' => 'before_event', 'offset_days' => 30],
                ['label' => 'Damage deposit', 'percent' => 0, 'due_rule' => 'before_event', 'offset_days' => 7, 'refundable' => true],
            ],
            'refundable_deposit' => 20000,
            'refund_note' => 'The booking deposit is non-refundable. The KES 20,000 damage deposit is refunded within 7 days after the event.',
            'cancellation_by_client' => [['days_before' => 30, 'refund_percent' => 0], ['days_before' => 90, 'refund_percent' => 50]],
            'cancellation_by_vendor' => 'We refund everything paid within 7 days and help find another venue.',
            'postponement' => 'One free change of date if asked at least 60 days before.',
            'delivery_time' => 'On the event day',
            'late_delivery' => 'If the garden isn’t ready by the agreed time, we refund 10% of the hire fee per hour of delay.',
            'guest_count' => ['minimum' => 100, 'tolerance_percent' => 10],
            'overtime' => ['rate_per_hour' => 15000],
            'complaints_channel' => 'Email complaints@amanigardens.test; we reply within 2 working days.',
        ])->assertOk();

        $this->save('payments', ['payment_methods' => [['method' => 'mpesa_paybill', 'number' => '522522', 'account' => '1234567890']], 'etims' => 'self_declared'])->assertOk();

        foreach (range(1, 3) as $i) {
            $this->actingAs($this->vendor, 'sanctum')->withHeaders(['X-Wedding' => ''])
                ->post('/api/my-storefront/photos', ['photo' => UploadedFile::fake()->image("garden-{$i}.jpg", 800, 600)])->assertOk();
        }

        return $this->save('venue', [
            'house_rules' => ['hire_from' => '10:00', 'hire_until' => '23:00', 'music_off_by' => '22:00', 'setup_from' => 'day_before',
                'breakdown_by' => '11:00', 'breakdown_next_day' => true, 'breakdown_penalty' => 10000, 'caterer_insurance' => true, 'no_plastic_walkways' => true],
            'spaces' => [
                ['name' => 'Main Garden', 'setting' => 'outdoor', 'capacity' => ['seated' => 300, 'cocktail' => 400], 'fee' => 250000,
                    'mandatory_extras' => [['label' => 'Security', 'price' => 12000]], 'optional_extras' => [['label' => 'Powder room', 'price' => 8000]]],
                ['name' => 'Terrace', 'setting' => 'covered', 'capacity' => ['seated' => 80], 'fee' => 90000],
            ],
            'room_types' => [['name' => 'Garden cottage', 'count' => 12, 'rates' => ['BB' => 9000, 'HB' => 12500]]],
        ])->assertOk()->json('data');
    }

    public function test_signing_up_as_a_vendor_makes_an_account_and_a_draft_storefront(): void
    {
        $this->withHeaders(['X-Wedding' => ''])->postJson('/api/register', [
            'name' => 'Wanjiru Kamau', 'email' => 'wanjiru@petals.test', 'password' => 'a-long-password-123',
            'password_confirmation' => 'a-long-password-123', 'account_type' => 'vendor', 'business_name' => 'Petals by Wanjiru',
            'accept_terms' => true,
        ])->assertCreated()->assertJsonPath('data.account.type', 'vendor');

        $storefront = Storefront::sole();
        $this->assertSame('petals-by-wanjiru', $storefront->slug);
        $this->assertSame('draft', $storefront->status);
        $this->assertSame('wanjiru@petals.test', $storefront->email);

        // A vendor's business name is required, as a planner's is.
        $this->withHeaders(['X-Wedding' => ''])->postJson('/api/register', [
            'name' => 'Otieno', 'email' => 'o@x.test', 'password' => 'a-long-password-123', 'password_confirmation' => 'a-long-password-123',
            'account_type' => 'vendor', 'accept_terms' => true,
        ])->assertUnprocessable()->assertJsonValidationErrors('business_name');
    }

    public function test_a_storefront_cannot_go_live_until_every_required_field_is_filled(): void
    {
        $draft = $this->send('publish')->assertUnprocessable()->json('missing');
        $this->assertEqualsCanonicalizing(['business', 'verification', 'services', 'terms', 'payments', 'portfolio'], array_keys($draft));
        $this->assertContains('complaints_channel', array_column($draft['terms'], 'field'));
        $this->assertContains('late_delivery', array_column($draft['terms'], 'field'));
        $this->assertContains('guest_count', array_column($draft['terms'], 'field'));
        $this->assertContains('overtime', array_column($draft['terms'], 'field'));

        $data = $this->completeOnboarding();
        $this->assertSame([], $data['missing']);
        $this->assertTrue($data['complete']);
        $this->assertSame('P051234567X', $data['kra_pin'], 'PINs are stored in capitals');

        $live = $this->send('publish')->assertOk()->json('data');
        $this->assertSame('published', $live['status']);

        // The public page shows exactly what was checked, with dates, never a bare "Verified".
        $page = $this->getJson('/api/storefronts/amani-gardens')->assertOk()->json('data');
        $labels = array_column($page['badges'], 'label');
        $today = now()->format('j M Y');
        $this->assertContains("KRA PIN format checked, {$today}", $labels);
        $this->assertContains("KRA PIN matched to AMANI GARDENS LIMITED, {$today}", $labels);
        $this->assertContains('Issues eTIMS invoices (self-declared)', $labels);
        $this->assertNotContains('Verified', $labels);
        $this->assertCount(2, $page['spaces']);
        $this->assertSame(400, $page['max_capacity']);
        $this->assertSame('22:00', $page['terms']['house_rules']['music_off_by']);
        $this->assertArrayNotHasKey('kra_pin', $page, 'the PIN itself is not public');

        // Taking away a required field sends a live storefront back to draft.
        $this->save('terms', ['late_delivery' => ''])->assertOk()->assertJsonPath('data.status', 'draft');
        $this->getJson('/api/storefronts/amani-gardens')->assertNotFound();
    }

    public function test_the_pin_check_says_what_is_wrong(): void
    {
        $this->save('business', ['legal_name' => 'Amani Gardens Limited', 'business_type' => 'sole_trader', 'kra_pin' => 'P051234567X'])->assertOk();
        $checks = collect($this->send('check-pin')->assertOk()->json('data.verifications'))->keyBy('check');
        $this->assertSame('failed', $checks['kra_pin_format']['status']);
        $this->assertStringContainsString('sole trader', $checks['kra_pin_format']['detail']);

        // KRA holds a different name: the vendor is told what KRA has.
        $this->save('business', ['legal_name' => 'Amani Events', 'business_type' => 'company'])->assertOk();
        $data = $this->send('check-pin')->assertOk()->json('data');
        $checks = collect($data['verifications'])->keyBy('check');
        $this->assertSame('passed', $checks['kra_pin_format']['status']);
        $this->assertSame('failed', $checks['kra_pin_lookup']['status']);
        $this->assertStringContainsString('AMANI GARDENS LIMITED', $checks['kra_pin_lookup']['detail']);
        $this->assertContains('kra_pin_lookup', array_column($data['missing']['verification'], 'field'));

        // Without a checker, only the format is checked, and that is said plainly.
        $this->app->instance(KraPinChecker::class, new \App\Services\Storefronts\UnavailableKraPinChecker);
        $checks = collect($this->send('check-pin')->assertOk()->json('data.verifications'))->keyBy('check');
        $this->assertSame('unavailable', $checks['kra_pin_lookup']['status']);
    }

    public function test_accepted_terms_are_never_edited_and_a_change_becomes_a_new_version(): void
    {
        $this->completeOnboarding();
        $storefront = Storefront::sole();
        $v1 = $storefront->currentTerms;
        $this->assertSame(1, $v1->version);

        // Before anyone accepts, edits change version 1 in place.
        $this->save('terms', ['postponement' => 'One free change of date if asked 90 days before.'])->assertOk();
        $this->assertSame(1, StorefrontTerms::count());

        $v1->acceptances()->create([
            'storefront_id' => $storefront->id, 'decision' => 'accepted', 'terms_snapshot' => $v1->toArray(), 'wedding_id' => $this->wedding->id,
        ]);
        $this->save('terms', ['postponement' => 'No postponements within 30 days of the event.'])->assertOk()->assertJsonPath('data.terms.version', 2);
        $this->assertSame('One free change of date if asked 90 days before.', $v1->fresh()->postponement);
        $v2 = $storefront->fresh()->currentTerms;
        $this->assertSame('No postponements within 30 days of the event.', $v2->postponement);
        $this->assertSame($v1->late_delivery, $v2->late_delivery, 'the new version starts from the last one');
        $this->assertSame('22:00', $v2->house_rules['music_off_by']);
    }

    public function test_the_directory_lists_published_storefronts_with_filters_and_staff_check_cr12s(): void
    {
        $this->completeOnboarding();
        $this->send('publish')->assertOk();
        Storefront::create(['account_id' => Account::create(['name' => 'Draft Co', 'type' => 'vendor'])->id, 'slug' => 'draft-co', 'trading_name' => 'Draft Co']);

        $all = $this->getJson('/api/storefronts')->assertOk()->json('data');
        $this->assertSame(['amani-gardens'], array_column($all, 'slug'));
        $this->assertSame(250000, (int) $all[0]['starting_price']);
        $this->assertCount(1, $this->getJson('/api/storefronts?category=venue&guests=350')->json('data'));
        $this->assertCount(0, $this->getJson('/api/storefronts?guests=500')->json('data'));
        $this->assertCount(0, $this->getJson('/api/storefronts?category=catering')->json('data'));
        $this->assertCount(1, $this->getJson('/api/storefronts?q=limuru')->json('data'));

        // Naoa staff review the CR12; the badge then names the check and its date.
        $staff = User::factory()->create(['is_superadmin' => true]);
        $storefront = Storefront::where('slug', 'amani-gardens')->sole();
        $queue = $this->actingAs($staff, 'sanctum')->withHeaders(['X-Wedding' => ''])->getJson('/api/console/storefronts?needs_review=1')->assertOk()->json('data');
        $this->assertSame(['amani-gardens'], array_column($queue, 'slug'));
        $this->actingAs($staff, 'sanctum')->withHeaders(['X-Wedding' => ''])->postJson("/api/console/storefronts/{$storefront->id}/review", ['check' => 'brs_cr12', 'status' => 'passed'])->assertOk();
        $labels = array_column($this->getJson('/api/storefronts/amani-gardens')->json('data.badges'), 'label');
        $this->assertContains('Company registration (CR12) checked by Naoa, '.now()->format('j M Y'), $labels);

        // A vendor can't reach the console.
        $this->actingAs($this->vendor, 'sanctum')->withHeaders(['X-Wedding' => ''])->getJson('/api/console/storefronts')->assertForbidden();

        // Staff pause a storefront: it leaves the directory and the vendor can't republish it.
        $this->actingAs($staff, 'sanctum')->withHeaders(['X-Wedding' => ''])->postJson("/api/console/storefronts/{$storefront->id}/suspend", ['suspended' => true])->assertOk();
        $this->assertCount(0, $this->getJson('/api/storefronts')->json('data'));
        $this->send('unpublish')->assertForbidden();
    }

    public function test_someone_without_a_vendor_account_has_no_storefront(): void
    {
        $couple = User::factory()->create();
        $this->actingAs($couple, 'sanctum')->withHeaders(['X-Wedding' => ''])->getJson('/api/my-storefront')->assertNotFound();
        $this->assertSame(0, Storefront::count());
    }
}
