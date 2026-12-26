<?php

namespace Tests\Feature;

use App\Models\ConsoleAuditLog;
use App\Models\GalleryItem;
use App\Models\Guest;
use App\Models\GuestbookEntry;
use App\Models\Payment;
use App\Models\Setting;
use App\Models\User;
use App\Models\Wedding;
use App\Tenancy\CurrentWedding;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/**
 * The Phase 4 console: Naoa staff manage accounts, weddings and plans, with
 * every change in the audit log — and never see a wedding's content.
 */
class ConsoleTest extends TestCase
{
    private User $staff;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        // Naoa staff belong to no wedding (made outside the test's wedding).
        $this->staff = CurrentWedding::run(null, fn () => User::factory()->create(['email' => 'staff@okjtech.co.ke']));
        $this->staff->forceFill(['is_superadmin' => true])->save();
        $this->owner = User::factory()->create(['email' => 'amina@example.com']);
        $this->wedding->account->members()->attach($this->owner->id, ['role' => 'owner']);
    }

    private function console(): static
    {
        return $this->actingAs($this->staff, 'sanctum')->withHeader('X-Wedding', '');
    }

    public function test_only_naoa_staff_can_open_the_console(): void
    {
        $this->actingAs($this->owner, 'sanctum')->withHeader('X-Wedding', '')->getJson('/api/console/overview')->assertForbidden();
        $this->app['auth']->forgetGuards();
        $this->withHeader('X-Wedding', '')->getJson('/api/console/overview')->assertUnauthorized();
        $this->console()->getJson('/api/console/overview')->assertOk()->assertJsonPath('data.weddings', 1);
    }

    public function test_signing_in_tells_the_app_you_are_naoa_staff(): void
    {
        $this->staff->forceFill(['password' => 'staff-password-123'])->save();
        $this->withHeader('X-Wedding', '')
            ->postJson('/api/login', ['email' => 'staff@okjtech.co.ke', 'password' => 'staff-password-123'])
            ->assertOk()->assertJsonPath('data.user.is_superadmin', true);
        $this->withHeader('X-Wedding', '')
            ->postJson('/api/login', ['email' => 'amina@example.com', 'password' => 'password'])
            ->assertOk()->assertJsonPath('data.user.is_superadmin', false)
            ->assertJsonPath('data.user.account.id', $this->wedding->account_id);
    }

    public function test_the_console_shows_counts_never_a_weddings_content(): void
    {
        Guest::factory()->create(['name' => 'Secret Guest Wanjiru', 'email' => 'wanjiru@private.example']);
        GuestbookEntry::create(['guest_name' => 'Auntie', 'message' => 'A very private message']);
        GalleryItem::factory()->create(['caption' => 'Private photo caption']);
        Setting::create(['key' => 'venue_address', 'value' => '12 Hidden Lane']);

        $responses = [
            $this->console()->getJson('/api/console/overview'),
            $this->console()->getJson('/api/console/accounts'),
            $this->console()->getJson("/api/console/accounts/{$this->wedding->account_id}"),
            $this->console()->getJson('/api/console/weddings'),
        ];
        foreach ($responses as $response) {
            $response->assertOk();
            foreach (['Secret Guest Wanjiru', 'wanjiru@private.example', 'A very private message', 'Private photo caption', '12 Hidden Lane'] as $private) {
                $this->assertStringNotContainsString($private, $response->getContent());
            }
        }

        $row = $this->console()->getJson('/api/console/weddings')->json('data.data.0');
        $this->assertSame(1, $row['counts']['guests']);
        $this->assertSame(1, $row['counts']['gallery_items']);

        // And the console doesn't open the wedding's own API for staff.
        $this->actingAs($this->staff, 'sanctum')->withHeader('X-Wedding', $this->wedding->slug)
            ->getJson('/api/guests')->assertForbidden();
    }

    public function test_accounts_can_be_found_by_name_or_owner_email(): void
    {
        $this->console()->getJson('/api/console/accounts?search=amina@')->assertOk()
            ->assertJsonPath('data.data.0.owner_email', 'amina@example.com');
        $this->console()->getJson('/api/console/accounts?search=nobody-at-all')->assertOk()->assertJsonCount(0, 'data.data');
    }

    public function test_suspending_closes_the_wedding_to_its_people_and_guests_and_is_audited(): void
    {
        $this->console()->patchJson("/api/console/weddings/{$this->wedding->id}/status", ['status' => 'suspended', 'reason' => 'Chargeback'])
            ->assertOk()->assertJsonPath('data.status', 'suspended');

        $this->app['auth']->forgetGuards();
        $this->withHeader('Authorization', '')->withHeader('X-Wedding', $this->wedding->slug)
            ->getJson('/api/public/settings')->assertNotFound()->assertJsonPath('reason', 'unavailable');
        $this->app['auth']->forgetGuards();
        $this->actingAs($this->owner, 'sanctum')->withHeader('X-Wedding', $this->wedding->slug)->getJson('/api/guests')->assertForbidden();

        $log = ConsoleAuditLog::sole();
        $this->assertSame(['wedding.status_changed', $this->staff->id, 'Chargeback'], [$log->action, $log->user_id, $log->details['reason']]);

        $this->console()->patchJson("/api/console/weddings/{$this->wedding->id}/status", ['status' => 'active', 'reason' => 'Resolved'])->assertOk();
        $this->app['auth']->forgetGuards();
        $this->actingAs($this->owner, 'sanctum')->withHeader('X-Wedding', $this->wedding->slug)->getJson('/api/guests')->assertOk();
    }

    public function test_deleting_a_wedding_needs_its_address_and_removes_all_its_data(): void
    {
        Storage::fake('public');
        Guest::factory()->count(2)->create();
        Storage::disk('public')->put("weddings/{$this->wedding->id}/uploads/a.jpg", 'x');
        $other = Wedding::factory()->create();
        CurrentWedding::run($other, fn () => Guest::factory()->create(['name' => 'Stays']));
        \Okjt\Kit\Content\ContactMessage::create(['name' => 'Amina', 'email' => 'amina@example.com', 'message' => 'Hi', 'status' => 'new']);
        \Okjt\Kit\Privacy\ErasureRequest::create(['name' => 'Brian', 'email' => 'brian@example.com']);
        CurrentWedding::run($other, fn () => \Okjt\Kit\Content\ContactMessage::create(['name' => 'Stays', 'email' => 's@example.com', 'message' => 'Hi', 'status' => 'new']));

        $this->console()->deleteJson("/api/console/weddings/{$this->wedding->id}", ['confirm' => 'wrong', 'reason' => 'Asked to'])
            ->assertUnprocessable()->assertJsonValidationErrors('confirm');

        $this->console()->deleteJson("/api/console/weddings/{$this->wedding->id}", ['confirm' => $this->wedding->slug, 'reason' => 'Couple asked to delete'])
            ->assertOk()->assertJsonPath('data.removed.guests', 2);

        $this->assertDatabaseMissing('weddings', ['id' => $this->wedding->id]);
        $this->assertSame(0, DB::table('guests')->where('wedding_id', $this->wedding->id)->count());
        $this->assertSame(0, DB::table('wedding_user')->where('wedding_id', $this->wedding->id)->count());
        $this->assertDatabaseHas('guests', ['name' => 'Stays']);
        // The kit's tables keep a wedding's rows by workspace_id: its enquiries and erasure requests go too.
        $this->assertSame(0, DB::table('okjt_contact_messages')->where('workspace_id', $this->wedding->id)->count());
        $this->assertSame(0, DB::table('okjt_erasure_requests')->where('workspace_id', $this->wedding->id)->count());
        $this->assertDatabaseHas('okjt_contact_messages', ['name' => 'Stays']);
        Storage::disk('public')->assertMissing("weddings/{$this->wedding->id}/uploads/a.jpg");
        $this->assertDatabaseHas('users', ['id' => $this->owner->id]); // sign-ins stay
        $this->assertSame('wedding.deleted', ConsoleAuditLog::sole()->action);
    }

    public function test_staff_can_give_an_account_a_plan_with_a_reason(): void
    {
        $this->console()->patchJson("/api/console/accounts/{$this->wedding->account_id}/plan", ['plan' => 'couple'])
            ->assertUnprocessable()->assertJsonValidationErrors('reason');

        $this->console()->patchJson("/api/console/accounts/{$this->wedding->account_id}/plan", ['plan' => 'couple', 'reason' => 'Launch partner'])
            ->assertOk()->assertJsonPath('data.plan', 'couple');

        $log = ConsoleAuditLog::sole();
        $this->assertSame('free', $log->details['before']['plan']);
        $this->assertSame('couple', $log->details['after']['plan']);
    }

    public function test_payments_and_the_audit_log_are_listed(): void
    {
        Payment::create(['account_id' => $this->wedding->account_id, 'reference' => 'naoa_abc', 'plan' => 'couple', 'amount' => 990000,
            'currency' => 'KES', 'status' => 'success', 'paid_at' => now()]);

        $this->console()->getJson('/api/console/payments')->assertOk()->assertJsonPath('data.data.0.amount', 9900);
        $this->console()->getJson('/api/console/overview')->assertOk()->assertJsonPath('data.revenue.KES', 9900);

        $this->console()->patchJson("/api/console/weddings/{$this->wedding->id}/status", ['status' => 'archived', 'reason' => 'Event over']);
        $this->console()->getJson('/api/console/audit')->assertOk()
            ->assertJsonPath('data.data.0.action', 'wedding.status_changed')
            ->assertJsonPath('data.data.0.by.email', 'staff@okjtech.co.ke');
    }
}
