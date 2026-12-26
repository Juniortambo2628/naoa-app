<?php

namespace Tests\Feature;

use App\Models\BudgetItem;
use App\Models\Conflict;
use App\Models\Contract;
use App\Models\Event;
use App\Models\Guest;
use App\Models\User;
use App\Models\Vendor;
use App\Models\WeddingRole;
use Tests\TestCase;

/**
 * Phase 4 part 2: the run-sheet (an event's slots with owners and vendors)
 * and its clash checks. The DJ and venue hours are the sample contracts'
 * (DJ to 1am, the venue's music off by 11pm); people are made up.
 */
class RunSheetTest extends TestCase
{
    private User $owner;

    private Event $reception;

    protected function setUp(): void
    {
        parent::setUp();
        $this->owner = User::factory()->create();
        $this->reception = Event::factory()->create(['name' => 'Reception', 'event_date' => '2026-12-12', 'is_main' => true, 'visibility' => 'public']);
    }

    private function slot(array $body, ?Event $event = null): array
    {
        return $this->actingAs($this->owner, 'sanctum')
            ->postJson('/api/run-sheet/events/'.($event ?? $this->reception)->id.'/slots', $body)->assertCreated()->json('data');
    }

    private function sheet(): array
    {
        return $this->actingAs($this->owner, 'sanctum')->getJson('/api/run-sheet')->assertOk()->json('data');
    }

    private function vendor(string $name, string $category, ?array $contract = null): Vendor
    {
        $vendor = Vendor::create(['name' => $name]);
        $item = BudgetItem::factory()->create(['category' => $category, 'name' => $name]);
        $item->forceFill(['vendor_id' => $vendor->id])->save();
        if ($contract) {
            Contract::create($contract + ['vendor_id' => $vendor->id, 'budget_item_id' => $item->id, 'currency' => 'KES', 'event_date' => '2026-12-12']);
        }

        return $vendor;
    }

    public function test_slots_come_in_time_order_and_only_the_programme_is_public(): void
    {
        $this->slot(['title' => 'First dance', 'start_time' => '20:30']);
        $this->slot(['title' => 'Last song', 'start_time' => '00:30']);
        $this->slot(['title' => 'Tent and chairs set up', 'start_time' => '07:00', 'end_time' => '10:00', 'kind' => 'setup']);
        $this->slot(['title' => 'Guests arrive', 'start_time' => '14:00']);

        $this->assertSame(['Tent and chairs set up', 'Guests arrive', 'First dance', 'Last song'], array_column($this->sheet()['events'][0]['slots'], 'title'));

        $public = $this->getJson('/api/schedule/full')->assertOk()->json('data.0.schedule_items');
        $this->assertNotContains('Tent and chairs set up', array_column($public, 'title'));
        $this->assertCount(3, $public);
    }

    public function test_a_vendor_outside_their_booked_hours_is_flagged_until_the_slot_moves(): void
    {
        $decor = $this->vendor('Bloom Décor', 'decor', ['service_start' => '08:00', 'service_end' => '18:00']);
        $setup = $this->slot(['title' => 'Décor set-up', 'start_time' => '06:30', 'end_time' => '09:00', 'kind' => 'setup', 'vendor_id' => $decor->id]);

        $conflicts = $this->sheet()['events'][0]['conflicts'];
        $this->assertSame(['run_sheet_vendor_hours'], array_column($conflicts, 'kind'));
        $this->assertStringContainsString('06:30–09:00', $conflicts[0]['message']);
        $this->assertStringContainsString('08:00–18:00', $conflicts[0]['message']);
        // Run-sheet clashes stay off the budget page.
        $this->assertSame([], $this->actingAs($this->owner, 'sanctum')->getJson('/api/budget')->json('data.conflicts'));

        $this->actingAs($this->owner, 'sanctum')->putJson("/api/run-sheet/slots/{$setup['id']}", ['start_time' => '08:00'])->assertOk();
        $this->assertSame([], $this->sheet()['events'][0]['conflicts']);
    }

    public function test_music_past_the_venues_cut_off_is_flagged_and_can_be_dismissed(): void
    {
        $this->vendor('Garden Venue', 'venue', ['music_off_by' => '23:00']);
        $dj = $this->vendor('DJ Sample', 'music', ['service_start' => '14:00', 'service_end' => '01:00']);
        $this->slot(['title' => 'Dance floor opens', 'start_time' => '21:00', 'end_time' => '00:30', 'vendor_id' => $dj->id]);

        $conflict = collect($this->sheet()['events'][0]['conflicts'])->firstWhere('kind', 'run_sheet_curfew');
        $this->assertStringContainsString('runs until 00:30', $conflict['message']);
        $this->assertStringContainsString('off by 23:00', $conflict['message']);

        $this->actingAs($this->owner, 'sanctum')->postJson("/api/run-sheet/conflicts/{$conflict['id']}/dismiss")->assertOk();
        $this->slot(['title' => 'Cake cutting', 'start_time' => '19:00']); // re-runs the checks
        $this->assertNull(collect($this->sheet()['events'][0]['conflicts'])->firstWhere('kind', 'run_sheet_curfew'));
        $this->assertSame('dismissed', Conflict::where('kind', 'run_sheet_curfew')->value('status'));
    }

    public function test_one_person_in_two_places_at_once_is_flagged(): void
    {
        $aunt = Guest::factory()->create(['name' => 'Mary Wanjiru']);
        $contact = WeddingRole::create(['guest_id' => $aunt->id, 'role' => 'family_contact', 'side' => 'bride']);
        $speech = WeddingRole::create(['guest_id' => $aunt->id, 'role' => 'speech', 'side' => 'bride']);
        $church = Event::factory()->create(['name' => 'Church service', 'event_date' => '2026-12-12']);

        $this->slot(['title' => 'Receive the groom’s family', 'start_time' => '11:00', 'end_time' => '11:45', 'wedding_role_id' => $contact->id], $church);
        $this->slot(['title' => 'Family speeches', 'start_time' => '11:30', 'wedding_role_id' => $speech->id]);
        $this->slot(['title' => 'Bride’s family speech', 'start_time' => '16:00', 'wedding_role_id' => $speech->id]);

        $all = collect($this->sheet()['events'])->flatMap(fn ($e) => $e['conflicts']);
        $this->assertCount(1, $all);
        $this->assertSame('Mary Wanjiru has two slots at the same time', $all[0]['title']);
        $this->assertStringContainsString('(11:00–11:45, Church service)', $all[0]['message']);
    }

    public function test_owners_and_vendors_come_from_this_wedding_and_viewers_cannot_edit(): void
    {
        $guest = Guest::factory()->create(['name' => 'Brian Otieno']);
        $mc = WeddingRole::create(['guest_id' => $guest->id, 'role' => 'mc']);
        $slot = $this->slot(['title' => 'MC welcomes guests', 'start_time' => '14:30', 'wedding_role_id' => $mc->id]);
        $this->assertSame(['name' => 'Brian Otieno', 'label' => 'MC'], array_intersect_key($slot['owner'], ['name' => 1, 'label' => 1]));
        $this->assertSame([['id' => $mc->id, 'name' => 'Brian Otieno', 'label' => 'MC']], $this->sheet()['owners']);

        $other = \App\Models\Wedding::factory()->create();
        $foreign = \App\Tenancy\CurrentWedding::run($other, fn () => Vendor::create(['name' => 'Elsewhere Ltd']));
        $this->actingAs($this->owner, 'sanctum')->postJson("/api/run-sheet/events/{$this->reception->id}/slots", ['title' => 'x', 'start_time' => '10:00', 'vendor_id' => $foreign->id])->assertUnprocessable();

        $viewer = User::factory()->viewer()->create();
        $this->actingAs($viewer, 'sanctum')->getJson('/api/run-sheet')->assertOk();
        $this->actingAs($viewer, 'sanctum')->deleteJson("/api/run-sheet/slots/{$slot['id']}")->assertForbidden();
    }
}
