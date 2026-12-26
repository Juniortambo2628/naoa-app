<?php

namespace Tests\Feature;

use App\Models\Guest;
use App\Models\Setting;
use App\Models\User;
use App\Models\Wedding;
use App\Tenancy\CurrentWedding;
use Tests\TestCase;

/**
 * The Phase 1 gate: one wedding's people and guests can never see or change
 * another wedding's data, whichever way they ask.
 */
class WeddingIsolationTest extends TestCase
{
    private Wedding $other;

    private User $owner;

    private User $otherOwner;

    protected function setUp(): void
    {
        parent::setUp();
        $this->owner = User::factory()->create();

        $this->other = Wedding::factory()->create();
        $this->otherOwner = CurrentWedding::run($this->other, fn () => User::factory()->create());
    }

    /** Make $callback's records in the other wedding. */
    private function inOther(callable $callback): mixed
    {
        return CurrentWedding::run($this->other, $callback);
    }

    public function test_lists_only_show_the_current_weddings_records(): void
    {
        Guest::factory()->create(['name' => 'Ours']);
        $this->inOther(fn () => Guest::factory()->create(['name' => 'Theirs']));

        $names = collect($this->actingAs($this->owner, 'sanctum')->getJson('/api/guests')->assertOk()->json('data'))
            ->pluck('name');

        $this->assertContains('Ours', $names);
        $this->assertNotContains('Theirs', $names);
    }

    public function test_another_weddings_record_is_not_found_by_id(): void
    {
        $theirs = $this->inOther(fn () => Guest::factory()->create());

        $this->actingAs($this->owner, 'sanctum')
            ->putJson("/api/guests/{$theirs->id}", ['name' => 'Hijacked'])->assertNotFound();
        $this->actingAs($this->owner, 'sanctum')->deleteJson("/api/guests/{$theirs->id}")->assertNotFound();

        $this->assertDatabaseHas('guests', ['id' => $theirs->id, 'name' => $theirs->name, 'deleted_at' => null]);
    }

    public function test_bulk_actions_reject_another_weddings_ids(): void
    {
        $theirs = $this->inOther(fn () => Guest::factory()->create());

        $this->actingAs($this->owner, 'sanctum')
            ->postJson('/api/guests/bulk-delete', ['ids' => [$theirs->id]])
            ->assertUnprocessable();

        $this->assertDatabaseHas('guests', ['id' => $theirs->id, 'deleted_at' => null]);
    }

    public function test_you_cannot_open_a_wedding_you_are_not_part_of(): void
    {
        $this->actingAs($this->owner, 'sanctum')
            ->withHeader('X-Wedding', $this->other->slug)
            ->getJson('/api/guests')
            ->assertForbidden();
    }

    public function test_requests_without_a_wedding_are_refused_and_unknown_ones_not_found(): void
    {
        $this->actingAs($this->owner, 'sanctum')->withHeader('X-Wedding', '')->getJson('/api/guests')->assertStatus(400);
        $this->withHeader('X-Wedding', 'no-such-wedding')->getJson('/api/public/settings')->assertNotFound();
    }

    public function test_suspended_weddings_are_closed_to_their_people(): void
    {
        $this->wedding->update(['status' => Wedding::STATUS_SUSPENDED]);

        $this->actingAs($this->owner, 'sanctum')->getJson('/api/guests')->assertForbidden();
    }

    public function test_settings_and_guest_emails_are_per_wedding(): void
    {
        Setting::create(['key' => 'bride_name', 'value' => 'Amina']);
        $this->inOther(fn () => Setting::create(['key' => 'bride_name', 'value' => 'Beatrice']));
        Guest::factory()->create(['email' => 'same@example.com']);

        $this->assertSame('Amina', Setting::getValue('bride_name'));
        $this->assertSame('Beatrice', $this->inOther(fn () => Setting::getValue('bride_name')));

        // The same guest can be invited to two weddings.
        $this->actingAs($this->otherOwner, 'sanctum')
            ->withHeader('X-Wedding', $this->other->slug)
            ->postJson('/api/guests', ['name' => 'Same Person', 'email' => 'same@example.com'])
            ->assertCreated();
    }

    public function test_guest_codes_only_work_on_their_own_wedding_site(): void
    {
        $theirs = $this->inOther(fn () => Guest::factory()->create());

        $this->getJson("/api/guests/code/{$theirs->unique_code}")->assertNotFound();
        $this->withHeader('X-Wedding', $this->other->slug)
            ->getJson("/api/guests/code/{$theirs->unique_code}")->assertOk();
    }

    public function test_collaborators_and_users_are_the_weddings_own(): void
    {
        $ids = collect($this->actingAs($this->owner, 'sanctum')->getJson('/api/collaborators')->assertOk()->json('data'))->pluck('id');
        $this->assertEquals([$this->owner->id], $ids->all());

        $this->actingAs($this->owner, 'sanctum')->getJson('/api/users')->assertOk()->assertJsonCount(1, 'data');

        // Can't change or remove someone from another wedding.
        $this->actingAs($this->owner, 'sanctum')
            ->patchJson("/api/collaborators/{$this->otherOwner->id}/role", ['role' => 'viewer'])->assertNotFound();
        $this->actingAs($this->owner, 'sanctum')->deleteJson("/api/users/{$this->otherOwner->id}")->assertNotFound();
        $this->assertSame('owner', $this->otherOwner->roleIn($this->other));
    }

    public function test_roles_are_per_wedding(): void
    {
        $this->owner->setRoleIn($this->other, User::ROLE_VIEWER);

        $this->actingAs($this->owner, 'sanctum')
            ->withHeader('X-Wedding', $this->other->slug)
            ->postJson('/api/guests', ['name' => 'Nope'])
            ->assertForbidden();

        $this->actingAs($this->owner, 'sanctum')
            ->withHeader('X-Wedding', $this->wedding->slug)
            ->postJson('/api/guests', ['name' => 'Fine'])
            ->assertCreated();
    }

    public function test_inviting_someone_from_another_wedding_adds_them_without_a_password_link(): void
    {
        \Illuminate\Support\Facades\Mail::fake();

        $this->actingAs($this->owner, 'sanctum')
            ->postJson('/api/collaborators/invite', ['name' => 'Them', 'email' => $this->otherOwner->email, 'role' => 'editor'])
            ->assertCreated()
            ->assertJsonPath('data.invite_link', fn ($link) => ! str_contains($link, 'token='));

        $this->assertSame('editor', $this->otherOwner->roleIn($this->wedding));
        $this->assertSame('owner', $this->otherOwner->roleIn($this->other));
        $this->assertDatabaseMissing('password_reset_tokens', ['email' => $this->otherOwner->email]);

        // They now work on both, so this wedding can't change their sign-in.
        $this->actingAs($this->owner, 'sanctum')
            ->putJson("/api/users/{$this->otherOwner->id}", ['name' => 'Them', 'email' => $this->otherOwner->email, 'password' => 'new-password-123'])
            ->assertUnprocessable();

        // Removing them only takes them off this wedding.
        $this->actingAs($this->owner, 'sanctum')->deleteJson("/api/users/{$this->otherOwner->id}")->assertOk();
        $this->assertNull($this->otherOwner->fresh()->roleIn($this->wedding));
        $this->assertSame('owner', $this->otherOwner->fresh()->roleIn($this->other));
    }

    public function test_sign_in_lists_your_weddings(): void
    {
        $this->owner->setRoleIn($this->other, User::ROLE_EDITOR);

        $weddings = $this->withHeader('X-Wedding', '')
            ->postJson('/api/login', ['email' => $this->owner->email, 'password' => 'password'])
            ->assertOk()
            ->json('data.weddings');

        $this->assertEqualsCanonicalizing([$this->wedding->slug, $this->other->slug], array_column($weddings, 'slug'));
        $this->assertSame('editor', collect($weddings)->firstWhere('slug', $this->other->slug)['role']);

        $this->actingAs($this->owner, 'sanctum')->withHeader('X-Wedding', '')
            ->getJson('/api/weddings')->assertOk()->assertJsonCount(2, 'data');
    }
}
