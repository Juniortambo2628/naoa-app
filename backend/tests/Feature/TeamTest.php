<?php

namespace Tests\Feature;

use App\Models\Account;
use App\Models\User;
use App\Models\Wedding;
use App\Services\WeddingProvisioner;
use App\Tenancy\CurrentWedding;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/**
 * Phase 5 planner tools: a planning business's staff work on all its
 * weddings (new ones too) or chosen ones, managed by the account's owners.
 */
class TeamTest extends TestCase
{
    private User $planner;

    private Account $account;

    private Wedding $second;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        $this->account = $this->wedding->account;
        $this->account->update(['type' => Account::TYPE_PLANNER, 'name' => 'Zawadi Events']);
        $this->planner = User::factory()->create(['email' => 'zawadi@events.example']);
        $this->account->members()->attach($this->planner->id, ['role' => 'owner']);
        $this->second = Wedding::factory()->create(['account_id' => $this->account->id]);
        $this->planner->setRoleIn($this->second, User::ROLE_OWNER);
    }

    private function team(): static
    {
        return $this->actingAs($this->planner, 'sanctum')->withHeader('X-Wedding', '');
    }

    public function test_staff_on_all_weddings_join_every_wedding_including_new_ones(): void
    {
        $this->team()->postJson('/api/team', [
            'name' => 'Baraka', 'email' => 'baraka@events.example', 'wedding_role' => 'editor', 'all_weddings' => true,
        ])->assertCreated()->assertJsonPath('data.invite_link', fn ($link) => str_contains($link, '/accept-invite?'));

        $staff = User::where('email', 'baraka@events.example')->sole();
        $this->assertSame('editor', $staff->roleIn($this->wedding));
        $this->assertSame('editor', $staff->roleIn($this->second));

        $third = CurrentWedding::run(null, fn () => app(WeddingProvisioner::class)->create($this->planner, $this->account, ['partner_one' => 'Lulu', 'partner_two' => 'Sam']));
        $this->assertSame('editor', $staff->fresh()->roleIn($third));
    }

    public function test_staff_can_be_given_chosen_weddings_and_moved_between_them(): void
    {
        $this->team()->postJson('/api/team', [
            'name' => 'Imani', 'email' => 'imani@events.example', 'wedding_role' => 'viewer',
            'all_weddings' => false, 'wedding_ids' => [$this->second->id],
        ])->assertCreated();
        $staff = User::where('email', 'imani@events.example')->sole();
        $this->assertNull($staff->roleIn($this->wedding));
        $this->assertSame('viewer', $staff->roleIn($this->second));

        $this->team()->putJson("/api/team/{$staff->id}", [
            'wedding_role' => 'editor', 'all_weddings' => false, 'wedding_ids' => [$this->wedding->id],
        ])->assertOk();
        $staff = $staff->fresh();
        $this->assertSame('editor', $staff->roleIn($this->wedding));
        $this->assertNull($staff->roleIn($this->second));

        $members = collect($this->team()->getJson('/api/team')->assertOk()->json('data.members'));
        $this->assertEquals([$this->wedding->id], $members->firstWhere('email', 'imani@events.example')['wedding_ids']);
    }

    public function test_removing_staff_takes_away_every_wedding_but_keeps_their_sign_in(): void
    {
        $this->team()->postJson('/api/team', ['name' => 'B', 'email' => 'b@events.example', 'wedding_role' => 'editor', 'all_weddings' => true])->assertCreated();
        $staff = User::where('email', 'b@events.example')->sole();

        $this->team()->deleteJson("/api/team/{$staff->id}")->assertOk();

        $this->assertSame(0, DB::table('wedding_user')->where('user_id', $staff->id)->count());
        $this->assertFalse($this->account->members()->whereKey($staff->id)->exists());
        $this->assertDatabaseHas('users', ['id' => $staff->id]);
    }

    public function test_existing_naoa_users_are_added_without_a_password_link(): void
    {
        $existing = CurrentWedding::run(null, fn () => User::factory()->create(['email' => 'known@example.com']));

        $this->team()->postJson('/api/team', ['name' => 'Known', 'email' => 'known@example.com', 'wedding_role' => 'editor', 'all_weddings' => true])
            ->assertCreated()->assertJsonPath('data.invite_link', fn ($link) => str_ends_with($link, '/sign-in'));

        $this->assertDatabaseMissing('password_reset_tokens', ['email' => 'known@example.com']);
        $this->assertSame('editor', $existing->roleIn($this->second));
    }

    public function test_only_a_planner_accounts_owners_manage_the_team(): void
    {
        $editor = User::factory()->editor()->create();
        $this->actingAs($editor, 'sanctum')->withHeader('X-Wedding', '')->getJson('/api/team')->assertForbidden();

        $this->account->update(['type' => Account::TYPE_COUPLE]);
        $this->team()->getJson('/api/team')->assertForbidden();
    }

    public function test_weddings_from_another_account_cant_be_given_out(): void
    {
        $foreign = Wedding::factory()->create();

        $this->team()->postJson('/api/team', [
            'name' => 'X', 'email' => 'x@events.example', 'wedding_role' => 'editor', 'all_weddings' => false, 'wedding_ids' => [$foreign->id],
        ])->assertUnprocessable()->assertJsonValidationErrors('wedding_ids.0');
    }

    public function test_the_collaborator_limit_still_holds_per_wedding(): void
    {
        config(['naoa.billing.enabled' => true, 'naoa.billing.plans.free.limits.collaborators' => 1]);

        $this->team()->postJson('/api/team', ['name' => 'Y', 'email' => 'y@events.example', 'wedding_role' => 'editor', 'all_weddings' => true])
            ->assertUnprocessable()->assertJsonPath('reason', 'plan_limit');
        $this->assertDatabaseMissing('users', ['email' => 'y@events.example']); // nothing half-done
    }

    public function test_events_have_a_type_and_only_enabled_types_can_be_started(): void
    {
        $this->assertSame('wedding', $this->wedding->fresh()->event_type);
        $this->team()->postJson('/api/weddings', ['partner_one' => 'A', 'event_type' => 'birthday'])
            ->assertUnprocessable()->assertJsonValidationErrors('event_type');
        $this->team()->postJson('/api/weddings', ['partner_one' => 'A', 'event_type' => 'wedding'])
            ->assertCreated()->assertJsonPath('data.event_type', 'wedding');
    }
}
