<?php

namespace Tests\Feature;

use App\Models\ConsoleAuditLog;
use App\Models\Contribution;
use App\Models\User;
use Tests\TestCase;

/**
 * Community contributions to the traditions guide: readable by anyone,
 * added and voted on by people signed in to Naoa, ranked by how well
 * supported they are, hidden by enough flags, moderated by Naoa staff.
 */
class ContributionTest extends TestCase
{
    private User $amina;

    protected function setUp(): void
    {
        parent::setUp();
        $this->amina = User::factory()->create(['name' => 'Amina Wanjiru Otieno', 'email' => 'amina@example.com']);
        // As from Naoa's own pages (the traditions guide): no wedding.
        $this->withHeader('X-Wedding', '');
    }

    private function contribute(User $user, array $data = [])
    {
        return $this->actingAs($user, 'sanctum')->postJson('/api/contributions', $data + [
            'tradition_slug' => 'luo',
            'stage_key' => 'luo:ayie',
            'kind' => 'addition',
            'body' => 'In our family in Alego the ayie envelopes are handed over by the jagam, not the groom.',
            'accept_guidelines' => true,
        ]);
    }

    /** A published contribution with $up up-votes and $down down-votes. */
    private function withVotes(int $up, int $down, string $body): Contribution
    {
        $c = Contribution::create(['tradition_slug' => 'luo', 'kind' => 'addition', 'body' => $body, 'status' => 'visible', 'display_name' => 'X', 'user_id' => $this->amina->id]);
        $c->forceFill(['upvotes' => $up, 'downvotes' => $down])->save();

        return $c;
    }

    public function test_a_signed_in_person_adds_to_a_step_and_readers_see_only_their_first_name(): void
    {
        $this->contribute($this->amina)->assertCreated()->assertJsonPath('data.contributor', 'Amina')->assertJsonPath('data.mine', true);

        $this->app['auth']->forgetGuards();
        $response = $this->getJson('/api/traditions/luo/contributions')->assertOk()
            ->assertJsonPath('data.contributions.0.contributor', 'Amina')
            ->assertJsonPath('data.contributions.0.stage_key', 'luo:ayie')
            ->assertJsonPath('data.contributions.0.mine', false)
            ->assertJsonPath('data.by_stage.luo:ayie', 1);
        $this->assertStringNotContainsString('amina@example.com', $response->getContent());
        $this->assertStringNotContainsString('Wanjiru', $response->getContent());
    }

    public function test_reading_is_open_but_writing_needs_an_account(): void
    {
        $this->getJson('/api/traditions/luo/contributions')->assertOk();
        $this->getJson('/api/traditions/atlantis/contributions')->assertNotFound();
        $this->postJson('/api/contributions', ['tradition_slug' => 'luo', 'kind' => 'addition', 'body' => str_repeat('a', 30), 'accept_guidelines' => true])
            ->assertUnauthorized();
    }

    public function test_what_can_be_contributed(): void
    {
        $this->contribute($this->amina, ['stage_key' => 'kikuyu:ruracio'])->assertStatus(422)->assertJsonValidationErrors('stage_key');
        $this->contribute($this->amina, ['accept_guidelines' => false])->assertStatus(422)->assertJsonValidationErrors('accept_guidelines');
        $this->contribute($this->amina, ['body' => 'Too short'])->assertStatus(422)->assertJsonValidationErrors('body');
        $this->contribute($this->amina, ['community_name' => 'Ilchamus'])->assertStatus(422)->assertJsonValidationErrors('tradition_slug');

        // A community the guide doesn't cover yet.
        $this->contribute($this->amina, ['tradition_slug' => null, 'stage_key' => null, 'community_name' => 'ilchamus', 'kind' => 'addition'])
            ->assertCreated()->assertJsonPath('data.kind', 'new_community');
        $this->getJson('/api/contributions/communities')->assertOk()
            ->assertJsonPath('data.0.name', 'Ilchamus')
            ->assertJsonCount(1, 'data.0.contributions');
    }

    public function test_one_vote_each_never_on_your_own_and_it_can_be_changed_or_taken_back(): void
    {
        $id = $this->contribute($this->amina)->json('data.id');
        $brian = User::factory()->create();

        $this->actingAs($this->amina, 'sanctum')->postJson("/api/contributions/{$id}/vote", ['value' => 1])->assertStatus(422);

        $this->actingAs($brian, 'sanctum')->postJson("/api/contributions/{$id}/vote", ['value' => 1])->assertOk()
            ->assertJsonPath('data.upvotes', 1)->assertJsonPath('data.my_vote', 1);
        $this->actingAs($brian, 'sanctum')->postJson("/api/contributions/{$id}/vote", ['value' => 1])->assertJsonPath('data.upvotes', 1);
        $this->actingAs($brian, 'sanctum')->postJson("/api/contributions/{$id}/vote", ['value' => -1])
            ->assertJsonPath('data.upvotes', 0)->assertJsonPath('data.downvotes', 1);
        $this->actingAs($brian, 'sanctum')->postJson("/api/contributions/{$id}/vote", ['value' => 0])
            ->assertJsonPath('data.downvotes', 0)->assertJsonPath('data.my_vote', 0);
    }

    public function test_a_few_votes_do_not_outrank_many_and_reviewed_ones_come_first(): void
    {
        $this->withVotes(2, 0, 'Two people agree with this one so far.');
        $this->withVotes(40, 5, 'Forty people agree, five do not.');
        $this->withVotes(0, 0, 'Nobody has voted on this one yet.');
        $reviewed = $this->withVotes(1, 0, 'Reviewed by Naoa.');
        $reviewed->forceFill(['status' => 'promoted'])->save();

        $bodies = collect($this->getJson('/api/traditions/luo/contributions')->json('data.contributions'))->pluck('body')->all();

        $this->assertSame(['Reviewed by Naoa.', 'Forty people agree, five do not.', 'Two people agree with this one so far.', 'Nobody has voted on this one yet.'], $bodies);
    }

    public function test_three_peoples_flags_hide_it_until_a_moderator_looks(): void
    {
        $id = $this->contribute($this->amina)->json('data.id');
        [$a, $b, $c] = User::factory()->count(3)->create();

        $this->actingAs($a, 'sanctum')->postJson("/api/contributions/{$id}/flag", ['reason' => 'sacred_or_private'])->assertOk();
        $this->actingAs($a, 'sanctum')->postJson("/api/contributions/{$id}/flag", ['reason' => 'inaccurate'])->assertOk(); // still one flag
        $this->actingAs($b, 'sanctum')->postJson("/api/contributions/{$id}/flag", ['reason' => 'inaccurate'])->assertOk();
        $this->assertSame('visible', Contribution::find($id)->status);

        $this->actingAs($c, 'sanctum')->postJson("/api/contributions/{$id}/flag", ['reason' => 'offensive'])->assertOk();
        $this->assertSame('hidden', Contribution::find($id)->status);
        $this->assertSame(3, Contribution::find($id)->flags_count);
        $this->getJson('/api/traditions/luo/contributions')->assertJsonCount(0, 'data.contributions');
        $this->actingAs($a, 'sanctum')->postJson("/api/contributions/{$id}/vote", ['value' => 1])->assertNotFound();
    }

    public function test_contributors_remove_only_their_own(): void
    {
        $id = $this->contribute($this->amina)->json('data.id');

        $this->actingAs(User::factory()->create(), 'sanctum')->deleteJson("/api/contributions/{$id}")->assertForbidden();
        $this->actingAs($this->amina, 'sanctum')->deleteJson("/api/contributions/{$id}")->assertOk();
        $this->assertSoftDeleted('contributions', ['id' => $id]);
    }

    public function test_naoa_staff_see_everything_and_moderate_with_an_audit_trail(): void
    {
        $id = $this->contribute($this->amina)->json('data.id');
        $flagger = User::factory()->create();
        $this->actingAs($flagger, 'sanctum')->postJson("/api/contributions/{$id}/flag", ['reason' => 'inaccurate', 'note' => 'Not in Alego'])->assertOk();

        $this->actingAs($this->amina, 'sanctum')->getJson('/api/console/contributions')->assertForbidden();

        $staff = User::factory()->create();
        $staff->forceFill(['is_superadmin' => true])->save();
        $this->actingAs($staff, 'sanctum')->getJson('/api/console/contributions?status=flagged')->assertOk()
            ->assertJsonPath('data.counts.flagged', 1)
            ->assertJsonPath('data.contributions.data.0.user.email', 'amina@example.com')
            ->assertJsonPath('data.contributions.data.0.flags.0.note', 'Not in Alego');

        $this->actingAs($staff, 'sanctum')->patchJson("/api/console/contributions/{$id}", ['status' => 'hidden', 'note' => 'Checking with elders'])->assertOk();
        $this->getJson('/api/traditions/luo/contributions')->assertJsonCount(0, 'data.contributions');
        $this->actingAs($staff, 'sanctum')->getJson('/api/console/contributions?status=hidden')->assertJsonPath('data.contributions.data.0.id', $id);

        $this->actingAs($staff, 'sanctum')->patchJson("/api/console/contributions/{$id}", ['status' => 'promoted'])->assertOk();
        $this->getJson('/api/traditions/luo/contributions')->assertJsonPath('data.contributions.0.reviewed', true);
        $this->assertSame(['contribution.hidden', 'contribution.promoted'], ConsoleAuditLog::orderBy('id')->pluck('action')->all());
    }

    public function test_a_deleted_account_leaves_its_contributions_without_a_name(): void
    {
        $id = $this->contribute($this->amina)->json('data.id');
        $this->amina->delete();

        $this->assertNull(Contribution::find($id)->display_name);
        $this->getJson('/api/traditions/luo/contributions')->assertJsonPath('data.contributions.0.contributor', null);
    }
}
