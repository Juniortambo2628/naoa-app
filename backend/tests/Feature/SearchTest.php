<?php

namespace Tests\Feature;

use App\Models\BudgetItem;
use App\Models\Event;
use App\Models\Gift;
use App\Models\Guest;
use App\Models\ScheduleItem;
use App\Models\SongRequest;
use App\Models\Task;
use App\Models\User;
use App\Models\Wedding;
use App\Models\WeddingRole;
use App\Tenancy\CurrentWedding;
use Tests\TestCase;

/** The dashboard's search (GET /search): this wedding's records, and only what its people may see. */
class SearchTest extends TestCase
{
    private Guest $guest;

    protected function setUp(): void
    {
        parent::setUp();
        $this->guest = Guest::factory()->create(['name' => 'Baraka Example', 'group' => 'Family', 'email' => 'baraka@example.com', 'phone' => '+254700000001', 'rsvp_status' => 'declined']);
        Task::factory()->create(['title' => 'Call Baraka about the tent', 'due_date' => '2027-01-14', 'completed_at' => null]);
        BudgetItem::factory()->create(['name' => 'Tents and chairs', 'vendor' => 'Baraka Tents', 'estimated' => 48123]);
        $event = Event::factory()->create(['name' => 'Baraka welcome lunch', 'venue' => 'Example Gardens', 'event_date' => '2027-01-15']);
        ScheduleItem::factory()->create(['event_id' => $event->id, 'title' => 'Speech by Baraka', 'kind' => 'programme']);
        ScheduleItem::factory()->create(['event_id' => $event->id, 'title' => 'Baraka sets up', 'kind' => 'setup']);
        Gift::factory()->create(['name' => 'Baraka tea set']);
        WeddingRole::create(['guest_id' => $this->guest->id, 'role' => 'mc']);
        SongRequest::factory()->create(['song_title' => 'Baraka', 'artist' => 'An Example Band']);
        CurrentWedding::run(Wedding::factory()->create(), fn () => Guest::factory()->create(['name' => 'Baraka Elsewhere']));
    }

    private function found(string $q, ?User $as = null): array
    {
        return $this->actingAs($as ?? User::factory()->create(), 'sanctum')->getJson('/api/search?q='.urlencode($q))->assertOk()->json('data');
    }

    private function titles(string $q, ?User $as = null): array
    {
        return array_map(fn ($r) => "{$r['type']}: {$r['title']}", $this->found($q, $as));
    }

    public function test_it_finds_every_kind_of_record_and_none_of_another_weddings(): void
    {
        $all = [
            'guest: Baraka Example', 'task: Call Baraka about the tent', 'budget: Tents and chairs', 'event: Baraka welcome lunch',
            'programme: Speech by Baraka', 'gift: Baraka tea set', 'team: Baraka Example', 'song: Baraka',
        ];
        $this->assertSame($all, $this->titles('baraka'));
        $this->assertSame($all, $this->titles('baraka', User::factory()->create(['role' => User::ROLE_VIEWER])));
    }

    public function test_every_word_must_match_in_any_order(): void
    {
        $this->assertSame(['guest: Baraka Example'], $this->titles('family baraka'));
        $this->assertSame([], $this->titles('baraka elsewhere'));
        $this->assertSame([], $this->titles('b'));
        $this->assertSame([], $this->titles(''));
    }

    public function test_it_never_gives_contacts_codes_or_money(): void
    {
        $this->assertSame([['type' => 'guest', 'id' => $this->guest->id, 'title' => 'Baraka Example', 'text' => 'Family']], $this->found('baraka@example.com'));
        $this->assertSame([], $this->titles('48123'));
        $this->assertSame([], $this->titles($this->guest->unique_code));
    }

    public function test_only_the_weddings_people_can_search_it(): void
    {
        $this->getJson('/api/search?q=baraka')->assertUnauthorized();
        $stranger = CurrentWedding::run(Wedding::factory()->create(), fn () => User::factory()->create());
        $this->actingAs($stranger, 'sanctum')->getJson('/api/search?q=baraka')->assertForbidden();
    }

    public function test_a_deleted_guest_is_not_found(): void
    {
        $this->guest->delete();
        $this->assertNotContains('guest: Baraka Example', $this->titles('baraka'));
        $this->assertNotContains('team: Baraka Example', $this->titles('baraka'));
    }
}
