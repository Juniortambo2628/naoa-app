<?php

namespace Tests\Feature;

use App\Models\Bill;
use App\Models\BudgetItem;
use App\Models\Contract;
use App\Models\Event;
use App\Models\Guest;
use App\Models\Suggestion;
use App\Models\Task;
use App\Models\User;
use App\Models\Vendor;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/**
 * Phase 4 part 3: guest stays with shared rooms and a room list, couple-paid
 * rooms on the budget, and the remaining suggestion triggers of plan §4.2.
 * Names are made up.
 */
class GuestStaysTest extends TestCase
{
    private User $owner;

    private string $date;

    protected function setUp(): void
    {
        parent::setUp();
        $this->owner = User::factory()->create();
        $this->date = now()->addMonths(4)->toDateString();
        $this->wedding->update(['event_date' => $this->date]);
    }

    private function api(): static
    {
        return $this->actingAs($this->owner, 'sanctum');
    }

    private function suggestions(string $rule): array
    {
        return array_values(array_filter($this->api()->getJson('/api/suggestions')->assertOk()->json('data'), fn ($s) => $s['rule'] === $rule));
    }

    public function test_bridesmaids_share_a_couple_paid_room_that_goes_on_the_budget_and_the_room_list(): void
    {
        $maids = Guest::factory()->count(3)->sequence(['name' => 'Akinyi Achieng'], ['name' => 'Joy Kerubo'], ['name' => 'Wanjiku Mwangi'])->create();
        $aunt = Guest::factory()->create(['name' => 'Mary Wanjiru']);
        $in = Carbon::parse($this->date)->subDay()->toDateString();
        $out = Carbon::parse($this->date)->addDay()->toDateString();

        $this->api()->postJson('/api/guest-stays', ['guest_ids' => $maids->pluck('id')->all(), 'property' => 'Lake Resort', 'room' => 'Room 2',
            'room_type' => 'Triple', 'meal_plan' => 'BB', 'check_in' => $in, 'check_out' => $out, 'payer' => 'couple', 'rate_per_night' => 12000])
            ->assertCreated()->assertJsonPath('data.added', 3);
        $this->api()->postJson('/api/guest-stays', ['guest_ids' => [$aunt->id], 'property' => 'lake resort ', 'room' => 'Room 5',
            'meal_plan' => 'HB', 'check_in' => $in, 'check_out' => $out, 'payer' => 'family', 'rate_per_night' => 9000])->assertCreated();

        $rooms = $this->api()->getJson('/api/guest-stays/room-list?property=Lake%20Resort')->assertOk()->json('data.rooms');
        $this->assertCount(2, $rooms);
        $this->assertSame(['Akinyi Achieng', 'Joy Kerubo', 'Wanjiku Mwangi'], $rooms[0]['guests']);
        $this->assertSame([2, 24000], [$rooms[0]['nights'], (int) $rooms[0]['cost']]);

        // One room's cost, not three: shared rooms are paid once.
        $line = BudgetItem::where('name', 'Rooms – Lake Resort')->first();
        $this->assertSame(['accommodation', 24000.0], [$line->category, $line->estimated]);

        $csv = $this->api()->get('/api/guest-stays/room-list?property=Lake%20Resort&format=csv')->assertOk()->streamedContent();
        $this->assertStringContainsString('Room,Guests,"Room type","Meal plan",Check-in,Check-out,Nights,"Paid by"', $csv);
        $this->assertStringContainsString('"Room 2","Akinyi Achieng, Joy Kerubo, Wanjiku Mwangi",Triple,BB,'.$in.','.$out.',2,Couple', $csv);

        // The couple stops paying: the line goes to zero but stays for the record.
        foreach ($this->api()->getJson('/api/guest-stays')->json('data.stays') as $stay) {
            $this->api()->putJson("/api/guest-stays/{$stay['id']}", ['payer' => 'guest'])->assertOk();
        }
        $this->assertSame(0.0, $line->fresh()->estimated);
    }

    public function test_a_property_with_guests_suggests_sending_its_room_list_unless_a_contract_deadline_already_does(): void
    {
        $guest = Guest::factory()->create();
        $stay = ['guest_ids' => [$guest->id], 'check_in' => $this->date, 'check_out' => Carbon::parse($this->date)->addDay()->toDateString()];
        $this->api()->postJson('/api/guest-stays', $stay + ['property' => 'Lake Resort'])->assertCreated();

        $room = $this->suggestions('room_list');
        $this->assertSame('Send Lake Resort your room list', $room[0]['title']);
        $this->assertSame(Carbon::parse($this->date)->subDays(14)->toDateString(), $room[0]['tasks'][0]['due_date']);

        Task::create(['title' => 'Submit the final rooming list to Garden Venue', 'category' => 'guests']);
        $this->api()->postJson('/api/guest-stays', $stay + ['property' => 'Garden Venue'])->assertCreated();
        $this->assertCount(1, $this->suggestions('room_list'));
    }

    public function test_contracts_quotes_ceremonies_and_the_wedding_date_raise_their_suggestions(): void
    {
        $contract = function (string $name, string $category) {
            $vendor = Vendor::create(['name' => $name]);
            $item = BudgetItem::factory()->create(['category' => $category]);
            Contract::create(['vendor_id' => $vendor->id, 'budget_item_id' => $item->id, 'currency' => 'KES']);

            return $vendor;
        };
        $contract('Tamu Caterers', 'catering');
        $contract('Lens Studio', 'photography');
        Guest::factory()->count(2)->create(['rsvp_status' => 'confirmed']);
        $quoted = Vendor::create(['name' => 'Bloom Décor']);
        Bill::create(['vendor_id' => $quoted->id, 'kind' => 'quote', 'status' => 'current', 'total' => 80000, 'valid_until' => now()->addDays(10)->toDateString()]);
        Event::factory()->create(['name' => 'Ruracio', 'tradition_slug' => 'kikuyu', 'stage_key' => 'ruracio', 'event_date' => now()->addMonths(2)->toDateString()]);

        $caterer = $this->suggestions('caterer_numbers')[0];
        $this->assertSame('Give Tamu Caterers your final guest numbers', $caterer['title']);
        $this->assertStringStartsWith('2 guests have confirmed', $caterer['detail']);
        $this->assertSame(Carbon::parse($this->date)->subDays(7)->toDateString(), $caterer['tasks'][0]['due_date']);

        $this->assertSame(Carbon::parse($this->date)->addDays(56)->toDateString(), $this->suggestions('photo_delivery')[0]['tasks'][0]['due_date']);
        $this->assertSame(now()->addDays(7)->toDateString(), $this->suggestions('quote_expiry')[0]['tasks'][0]['due_date']);
        $this->assertSame('Who speaks for the families at the Ruracio?', $this->suggestions('ceremony_elders')[0]['title']);

        $notice = $this->suggestions('registrar_notice')[0];
        $this->api()->postJson("/api/suggestions/{$notice['id']}/accept")->assertOk();
        $task = Task::where('title', 'Give notice of the marriage to the Registrar')->first();
        $this->assertSame(['legal', Carbon::parse($this->date)->subDays(45)->toDateString()], [$task->category, $task->due_date->toDateString()]);
        $this->assertStringContainsString(Carbon::parse($this->date)->subDays(21)->format('j M Y'), $task->notes);

        // Listing again doesn't raise anything twice.
        $this->api()->getJson('/api/suggestions');
        $this->assertSame(1, Suggestion::where('rule', 'caterer_numbers')->count());
    }

    public function test_stays_are_checked(): void
    {
        $guest = Guest::factory()->create();
        $this->api()->postJson('/api/guest-stays', ['guest_ids' => [$guest->id], 'property' => 'X', 'check_in' => $this->date, 'check_out' => $this->date])->assertUnprocessable();
        $other = \App\Models\Wedding::factory()->create();
        $stranger = \App\Tenancy\CurrentWedding::run($other, fn () => Guest::factory()->create());
        $this->api()->postJson('/api/guest-stays', ['guest_ids' => [$stranger->id], 'property' => 'X', 'check_in' => $this->date, 'check_out' => Carbon::parse($this->date)->addDay()->toDateString()])->assertUnprocessable();
        $viewer = User::factory()->viewer()->create();
        $this->actingAs($viewer, 'sanctum')->postJson('/api/guest-stays', ['guest_ids' => [$guest->id], 'property' => 'X', 'check_in' => $this->date, 'check_out' => Carbon::parse($this->date)->addDay()->toDateString()])->assertForbidden();
    }

    public function test_the_calendar_has_everything_dated_in_order(): void
    {
        $main = Event::factory()->create(['name' => 'Wedding day', 'event_date' => $this->date, 'event_time' => '10:00', 'is_main' => true]);
        $guest = Guest::factory()->create(['name' => 'Mary Wanjiru']);
        $in = Carbon::parse($this->date)->subDay()->toDateString();
        $this->api()->postJson('/api/guest-stays', ['guest_ids' => [$guest->id], 'property' => 'Lake Resort', 'check_in' => $in, 'check_out' => $this->date])->assertCreated();
        Task::create(['title' => 'Pay the tent balance', 'category' => 'budget', 'due_date' => Carbon::parse($this->date)->subDays(7)->toDateString(), 'budget_item_id' => BudgetItem::factory()->create()->id]);
        Task::create(['title' => 'Final guest numbers to the caterer', 'category' => 'vendors', 'due_date' => Carbon::parse($this->date)->subDays(7)->toDateString(), 'assigned_to' => $this->owner->id]);
        Task::create(['title' => 'Undated idea', 'category' => 'general']);

        $items = $this->api()->getJson('/api/plan-calendar')->assertOk()->json('data.items');
        $this->assertSame(
            [['payment', 'Pay the tent balance'], ['task', 'Final guest numbers to the caterer'], ['stay', 'Mary Wanjiru checks in at Lake Resort'], ['event', 'Wedding day']],
            array_map(fn ($i) => [$i['kind'], $i['title']], array_values(array_filter($items, fn ($i) => $i['kind'] !== 'deadline'))),
        );
        $this->assertSame($this->owner->id, $items[1]['person']['id']);
        $this->assertSame($main->id, end($items)['event_id']);
    }
}
