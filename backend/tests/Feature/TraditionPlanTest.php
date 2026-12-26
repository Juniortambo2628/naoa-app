<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Models\Guest;
use App\Models\Setting;
use App\Models\Task;
use App\Models\User;
use App\Support\Traditions;
use Tests\TestCase;

/**
 * "Plan it with Naoa": a community's ceremonies become the wedding's events,
 * each with a draft invitation and its to-dos, without ever duplicating an
 * event or replacing a design the couple made.
 */
class TraditionPlanTest extends TestCase
{
    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->create();
    }

    private function plan(array $stages, string $slug = 'luo')
    {
        return $this->actingAs($this->admin, 'sanctum')->postJson("/api/traditions/{$slug}/plan", ['stages' => $stages]);
    }

    public function test_the_backend_knows_every_community_and_stage_key(): void
    {
        $this->assertCount(20, Traditions::all());
        $ayie = Traditions::stage('luo:ayie');
        $this->assertSame('Ayie', $ayie['name']);
        $this->assertSame(3, $ayie['sequence']);
        $this->assertSame('families', $ayie['event']['invitees']);
        $this->assertNull(Traditions::stage('luo:nothing'));
    }

    public function test_chosen_steps_become_events_with_their_suggested_details(): void
    {
        $this->plan([
            ['key' => 'luo:ngeyo-dala', 'event_date' => now()->addMonths(2)->toDateString()],
            ['key' => 'luo:ayie', 'event_date' => now()->addMonths(3)->toDateString(), 'venue' => 'Mama’s home, Kisumu', 'design' => '{"pages":[]}'],
        ])->assertOk()->assertJsonPath('data.events.1.created', true)->assertJsonPath('data.events.1.design_saved', true);

        $ayie = Event::where('stage_key', 'luo:ayie')->sole();
        $this->assertSame('Ayie', $ayie->name);
        $this->assertSame('The mother’s consent', $ayie->description);
        $this->assertSame('bride_home', $ayie->hosted_at);
        $this->assertSame(['Envelopes for the named relatives'], $ayie->bring);
        $this->assertSame('Mama’s home, Kisumu', $ayie->venue);
        $this->assertSame('luo', $ayie->tradition_slug);
        $this->assertSame(3, $ayie->sequence);
        $this->assertFalse($ayie->isPublic(), 'traditional events are for the guests invited');
        $this->assertSame('{"pages":[]}', $ayie->design('invitation'));

        $this->assertSame(['luo'], json_decode(Setting::getValue('traditions'), true));
        $this->assertTrue(Task::where('title', 'Send the Ayie invitations')->exists());
        $this->assertSame(4, Task::count());
    }

    public function test_planning_again_updates_the_event_and_keeps_the_couples_design(): void
    {
        $this->plan([['key' => 'luo:ayie', 'event_date' => '2026-12-05', 'design' => '{"template":1}']])->assertOk();
        Event::where('stage_key', 'luo:ayie')->sole()->saveDesign('invitation', '{"mine":true}');

        $this->plan([['key' => 'luo:ayie', 'event_date' => '2026-12-12', 'design' => '{"template":2}']])
            ->assertOk()
            ->assertJsonPath('data.events.0.created', false)
            ->assertJsonPath('data.events.0.design_saved', false)
            ->assertJsonPath('data.tasks_added', 0);

        $ayie = Event::where('stage_key', 'luo:ayie')->sole();
        $this->assertSame('2026-12-12', $ayie->event_date->toDateString());
        $this->assertSame('{"mine":true}', $ayie->design('invitation'));
        $this->assertSame(2, Task::count());
        $this->assertSame(['luo'], json_decode(Setting::getValue('traditions'), true));
    }

    public function test_the_whole_wedding_day_list_can_be_invited_at_once(): void
    {
        $guest = Guest::factory()->create();
        Guest::factory()->create(['parent_guest_id' => $guest->id]);
        Guest::factory()->create();

        $this->plan([['key' => 'luo:meko', 'event_date' => '2026-12-19', 'invite_everyone' => true]])
            ->assertOk()
            ->assertJsonPath('data.events.0.invited', 3);
        $this->assertSame(3, Event::where('stage_key', 'luo:meko')->sole()->counts()['invited']);
    }

    public function test_only_plannable_steps_of_a_known_community(): void
    {
        $this->plan([['key' => 'luo:riso', 'event_date' => '2026-12-01']])->assertStatus(422); // part of meko
        $this->plan([['key' => 'kikuyu:ruracio', 'event_date' => '2026-12-01']])->assertStatus(422); // another community
        $this->plan([['key' => 'luo:ayie']])->assertStatus(422)->assertJsonValidationErrors('stages.0.event_date');
        $this->plan([['key' => 'atlantis:ayie', 'event_date' => '2026-12-01']], 'atlantis')->assertNotFound();
        $this->assertSame(0, Event::whereNotNull('stage_key')->count());
    }

    public function test_viewers_cannot_plan(): void
    {
        $viewer = User::factory()->create(['role' => User::ROLE_VIEWER]);

        $this->actingAs($viewer, 'sanctum')
            ->postJson('/api/traditions/luo/plan', ['stages' => [['key' => 'luo:ayie', 'event_date' => '2026-12-01']]])
            ->assertForbidden();
    }
}
