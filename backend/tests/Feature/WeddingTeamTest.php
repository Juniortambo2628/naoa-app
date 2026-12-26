<?php

namespace Tests\Feature;

use App\Models\BudgetItem;
use App\Models\Guest;
use App\Models\Suggestion;
use App\Models\Task;
use App\Models\User;
use App\Models\Vendor;
use App\Models\WeddingRole;
use Tests\TestCase;

/**
 * Phase 4 of the v2 plan: the Wedding Team page, key persons and the
 * suggestions the team raises. Names are made up.
 */
class WeddingTeamTest extends TestCase
{
    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        $this->owner = User::factory()->create();
        $this->wedding->update(['event_date' => now()->addMonths(6)->toDateString()]);
    }

    private function add(array $body): array
    {
        return $this->actingAs($this->owner, 'sanctum')->postJson('/api/wedding-team', $body)->assertCreated()->json();
    }

    /** Pending suggestions raised by the team (others, like the Registrar notice, come from the wedding date). */
    private function teamSuggestions(): array
    {
        $all = $this->actingAs($this->owner, 'sanctum')->getJson('/api/suggestions')->assertOk()->json('data');

        return array_values(array_filter($all, fn ($s) => in_array($s['rule'], ['bridal_party_added', 'mc_added', 'speakers_added', 'ushers_added'], true)));
    }

    private function team(?User $as = null): array
    {
        return $this->actingAs($as ?? $this->owner, 'sanctum')->getJson('/api/wedding-team')->assertOk()->json('data');
    }

    public function test_a_guest_group_becomes_the_bridal_party_and_suggestions_follow(): void
    {
        Guest::factory()->count(3)->create(['group' => 'Bridal Party']);
        Guest::factory()->create(['group' => 'Family']);

        $this->assertSame(3, $this->add(['group' => 'bridal party', 'role' => 'bridal_party', 'side' => 'bride'])['data']['added']);
        // Adding again doesn't duplicate anyone.
        $this->assertSame(0, $this->add(['group' => 'Bridal Party', 'role' => 'bridal_party', 'side' => 'bride'])['data']['added']);

        $suggestions = $this->teamSuggestions();
        $this->assertSame(['bridal_party_added'], array_column($suggestions, 'rule'));
        $this->assertCount(4, $suggestions[0]['tasks']);
        $this->assertSame(now()->addMonths(6)->subDays(60)->toDateString(), $suggestions[0]['tasks'][1]['due_date']);
        $this->assertSame(0, Task::count(), 'nothing is added until someone accepts');

        $this->actingAs($this->owner, 'sanctum')->postJson("/api/suggestions/{$suggestions[0]['id']}/accept")->assertOk()->assertJsonPath('data.added', 4);
        $this->assertSame(4, Task::count());
        $this->assertNotNull(Task::where('title', 'Book hair and make-up for the bridal party')->value('due_date'));

        // Accepted once; adding more of the bridal party doesn't raise it again.
        Guest::factory()->create(['group' => 'Bridal Party']);
        $this->add(['group' => 'Bridal Party', 'role' => 'bridal_party', 'side' => 'groom']);
        $this->assertSame([], $this->teamSuggestions());
    }

    public function test_a_dismissed_suggestion_stays_dismissed(): void
    {
        $mc = Guest::factory()->create();
        $this->add(['guest_ids' => [$mc->id], 'role' => 'mc']);
        $id = Suggestion::where('rule', 'mc_added')->value('id');

        $this->actingAs($this->owner, 'sanctum')->postJson("/api/suggestions/{$id}/dismiss")->assertOk();
        $other = Guest::factory()->create();
        $this->add(['guest_ids' => [$other->id], 'role' => 'mc', 'event_id' => null, 'title' => 'Reception']);

        $this->assertSame(1, Suggestion::where('rule', 'mc_added')->count());
        $this->assertSame([], $this->teamSuggestions());
        $this->assertSame(0, Task::count());
    }

    public function test_key_persons_come_from_the_team_and_the_vendors(): void
    {
        $mc = Guest::factory()->create(['name' => 'Brian Otieno', 'phone' => '0712000111']);
        $aunt = Guest::factory()->create(['name' => 'Mary Wanjiru', 'phone' => '0722000222']);
        $maid = Guest::factory()->create(['name' => 'Akinyi Achieng']);
        $friend = Guest::factory()->create(['name' => 'Joy Kerubo']);
        $this->add(['guest_ids' => [$mc->id], 'role' => 'mc']);
        $this->add(['guest_ids' => [$aunt->id], 'role' => 'family_contact', 'side' => 'bride']);
        $this->add(['guest_ids' => [$maid->id], 'role' => 'bridal_party', 'side' => 'bride', 'title' => 'Maid of honour']);
        $this->add(['guest_ids' => [$friend->id], 'role' => 'bridal_party', 'side' => 'bride', 'title' => 'Bridesmaid']);

        $vendor = Vendor::create(['name' => 'Glow by Example', 'phone' => '0733000333']);
        BudgetItem::factory()->create(['category' => 'beauty'])->forceFill(['vendor_id' => $vendor->id])->save();

        $team = $this->team();
        $this->assertSame(
            ['Maid of honour (bride’s side)', 'MC', 'Bride’s family point of contact', 'Hair and make-up'],
            array_column($team['key_persons'], 'label'),
        );
        $this->assertSame(['Akinyi Achieng', 'Brian Otieno', 'Mary Wanjiru', 'Glow by Example'], array_column($team['key_persons'], 'name'));
        $this->assertSame('0712000111', $team['key_persons'][1]['phone']);
        $this->assertSame(['party', 'party', 'day', 'family'], array_column($team['roles'], 'group'));
    }

    public function test_viewers_see_the_team_without_phone_numbers_and_cannot_change_it(): void
    {
        $mc = Guest::factory()->create(['phone' => '0712000111']);
        $this->add(['guest_ids' => [$mc->id], 'role' => 'mc']);
        $viewer = User::factory()->viewer()->create();

        $team = $this->team($viewer);
        $this->assertFalse($team['can_see_phones']);
        $this->assertNull($team['roles'][0]['guest']['phone']);
        $this->assertNull($team['key_persons'][0]['phone']);
        $this->actingAs($viewer, 'sanctum')->postJson('/api/wedding-team', ['guest_ids' => [$mc->id], 'role' => 'usher'])->assertForbidden();
    }

    public function test_a_custom_role_needs_a_name_and_roles_can_be_edited_and_removed(): void
    {
        $guest = Guest::factory()->create();
        $this->actingAs($this->owner, 'sanctum')->postJson('/api/wedding-team', ['guest_ids' => [$guest->id], 'role' => 'custom'])->assertUnprocessable();
        $this->add(['guest_ids' => [$guest->id], 'role' => 'custom', 'title' => 'Shoe-hiding negotiator']);

        $role = WeddingRole::first();
        $this->assertSame('Shoe-hiding negotiator', $role->label);
        $this->actingAs($this->owner, 'sanctum')->putJson("/api/wedding-team/{$role->id}", ['role' => 'committee', 'title' => 'Treasurer'])->assertOk()
            ->assertJsonPath('data.label', 'Committee member (Treasurer)')->assertJsonPath('data.key', true);
        $this->actingAs($this->owner, 'sanctum')->deleteJson("/api/wedding-team/{$role->id}")->assertOk();
        $this->assertSame(0, WeddingRole::count());
    }

    public function test_another_weddings_guests_cannot_be_added(): void
    {
        $other = \App\Models\Wedding::factory()->create();
        $stranger = \App\Tenancy\CurrentWedding::run($other, fn () => Guest::factory()->create());

        $this->actingAs($this->owner, 'sanctum')->postJson('/api/wedding-team', ['guest_ids' => [$stranger->id], 'role' => 'mc'])->assertUnprocessable();
    }
}
