<?php

namespace Tests\Feature;

use App\Models\BudgetItem;
use App\Models\Contract;
use App\Models\Event;
use App\Models\Guest;
use App\Models\GuestStay;
use App\Models\ScheduleItem;
use App\Models\User;
use App\Models\Vendor;
use App\Models\WeddingRole;
use App\Services\Documents\DocumentReader;
use App\Services\Plan\PlanApplier;
use Illuminate\Http\UploadedFile;
use Tests\Fakes\FakeDocumentReader;
use Tests\TestCase;

/**
 * Phase 4's "done when" (plan §7): a wedding's team, rooms and programme are
 * rebuilt from its documents. The three documents below follow the shape of
 * real Kenyan wedding paperwork (a key-persons "important pointers" sheet, a
 * hotel room list and a day programme); the people are made up.
 */
class PlanDocumentTest extends TestCase
{
    private User $owner;

    private Event $wedding_day;

    protected function setUp(): void
    {
        parent::setUp();
        $this->owner = User::factory()->create();
        $this->wedding_day = Event::factory()->create(['name' => 'Wedding day', 'event_date' => '2026-12-12', 'is_main' => true]);

        foreach (['Akinyi Achieng', 'Joy Kerubo', 'Wanjiku Mwangi', 'Brian Otieno', 'Mary Wanjiru', 'Peter Kamau'] as $name) {
            Guest::factory()->create(['name' => $name, 'phone' => null]);
        }
        $dj = Vendor::create(['name' => 'DJ Sample Entertainment']);
        $music = BudgetItem::factory()->create(['category' => 'music']);
        $music->forceFill(['vendor_id' => $dj->id])->save();
        $venue = Vendor::create(['name' => 'Garden Venue']);
        $hall = BudgetItem::factory()->create(['category' => 'venue']);
        Contract::create(['vendor_id' => $venue->id, 'budget_item_id' => $hall->id, 'currency' => 'KES', 'event_date' => '2026-12-12', 'music_off_by' => '23:00']);

        $this->app->instance(DocumentReader::class, new FakeDocumentReader([
            'POINTERS' => ['kind' => 'key_persons', 'vendor' => [], 'plan' => ['people' => [
                ['name' => 'BRIAN OTIENO', 'phone' => '0712 000 111', 'role_label' => 'MC'],
                ['name' => 'Akinyi', 'phone' => '0700 100 100', 'role_label' => 'Maid of Honour', 'side' => 'bride'],
                ['name' => 'Aunty Mary Wanjiru', 'phone' => '0722 000 222', 'role_label' => "Bride's family contact"],
                ['name' => 'Peter Kamau', 'phone' => null, 'role_label' => 'Lead usher'],
                ['name' => 'Uncle Tom Odhiambo', 'phone' => '0733 000 333', 'role_label' => 'Vote of thanks'],
                ['name' => 'Grace', 'phone' => null, 'role_label' => 'Gift table'],
            ]]],
            'ROOMS' => ['kind' => 'room_list', 'vendor' => [], 'plan' => ['property' => 'Lake Resort', 'rooms' => [
                ['guest_names' => ['Akinyi Achieng', 'Joy Kerubo', 'Wanjiku Mwangi'], 'room' => '12', 'room_type' => 'Triple', 'meal_plan' => 'bb', 'check_in' => '2026-12-11', 'check_out' => '2026-12-13', 'payer' => 'couple'],
                ['guest_names' => ['Mary Wanjiru'], 'room' => '14', 'room_type' => 'Double', 'meal_plan' => 'HB', 'check_in' => '2026-12-11', 'check_out' => '2026-12-12'],
            ]]],
            'PROGRAMME' => ['kind' => 'programme', 'vendor' => [], 'plan' => ['event_name' => 'Wedding Day', 'event_date' => '2026-12-12', 'slots' => [
                ['start_time' => '07:00', 'end_time' => '10:00', 'title' => 'Tent and décor set-up', 'kind' => 'setup'],
                ['start_time' => '14:00', 'title' => 'Guests arrive and are seated', 'person_name' => 'Peter Kamau'],
                ['start_time' => '15:00', 'title' => 'Couple’s entrance', 'person_name' => 'Brian Otieno', 'role_label' => 'MC'],
                ['start_time' => '17:30', 'title' => 'Vote of thanks', 'person_name' => 'Uncle Tom Odhiambo'],
                ['start_time' => '21:00', 'end_time' => '00:30', 'title' => 'Dance floor opens', 'vendor_name' => 'DJ Sample'],
            ]]],
        ]));
    }

    private function upload(string $marker): array
    {
        $file = UploadedFile::fake()->createWithContent(strtolower($marker).'.pdf', "%PDF-1.4\n% {$marker}\n%%EOF\n");

        return $this->actingAs($this->owner, 'sanctum')->post('/api/documents', ['files' => [$file]], ['Accept' => 'application/json'])->assertCreated()->json('data.0');
    }

    private function confirm(array $doc, array $body = []): array
    {
        return $this->actingAs($this->owner, 'sanctum')->postJson("/api/documents/{$doc['id']}/confirm", $body)->assertOk()->json();
    }

    public function test_a_weddings_team_rooms_and_programme_rebuild_from_its_documents(): void
    {
        // 1. The key-persons sheet: names are matched to guests ("Akinyi" → Akinyi Achieng; "Aunty" ignored).
        $pointers = $this->upload('POINTERS');
        $doc = $this->actingAs($this->owner, 'sanctum')->getJson("/api/documents/{$pointers['id']}")->assertOk()->json('data');
        $this->assertSame('needs_review', $doc['status']);
        $names = collect($doc['extraction']['matches']['names'])->pluck('guest.name', 'name')->all();
        $this->assertSame(['BRIAN OTIENO' => 'Brian Otieno', 'Akinyi' => 'Akinyi Achieng', 'Aunty Mary Wanjiru' => 'Mary Wanjiru', 'Peter Kamau' => 'Peter Kamau', 'Uncle Tom Odhiambo' => null, 'Grace' => null], $names);

        $result = $this->confirm($pointers, ['add_missing_guests' => true]);
        $this->assertSame([6, 2], [$result['data']['roles'], $result['data']['guests_added']]);
        $this->assertSame('Added 6 on the team, 2 new guests', $result['message']);

        $labels = WeddingRole::with('guest')->get()->mapWithKeys(fn ($r) => [$r->guest->name => $r->label])->all();
        $this->assertSame([
            'Brian Otieno' => 'MC', 'Akinyi Achieng' => 'Maid of Honour', 'Mary Wanjiru' => 'Bride’s family point of contact',
            'Peter Kamau' => 'Lead usher', 'Uncle Tom Odhiambo' => 'Vote of thanks', 'Grace' => 'Gift table',
        ], $labels);
        $this->assertSame('0712 000 111', Guest::where('name', 'Brian Otieno')->value('phone'), 'a phone on the sheet fills a guest without one');
        $this->assertSame('bride', WeddingRole::where('role', 'bridal_party')->value('side'));

        // 2. The room list: three bridesmaids share room 12, paid by the couple.
        $this->confirm($this->upload('ROOMS'));
        $this->assertSame(4, GuestStay::count());
        $this->assertSame(['12', 'Triple', 'BB', 'couple'], array_values(GuestStay::where('room', '12')->first()->only(['room', 'room_type', 'meal_plan', 'payer'])));
        $this->assertSame('guest', GuestStay::where('room', '14')->value('payer'));

        // 3. The programme: slots on the wedding day, owned by the team, with the DJ — and the clash checks run.
        $this->confirm($this->upload('PROGRAMME'));
        $slots = ScheduleItem::with('owner.guest', 'vendor')->where('event_id', $this->wedding_day->id)->get()->keyBy('title');
        $this->assertCount(5, $slots);
        $this->assertSame('setup', $slots['Tent and décor set-up']->kind);
        $this->assertSame('Peter Kamau', $slots['Guests arrive and are seated']->owner->guest->name);
        $this->assertSame('MC', $slots['Couple’s entrance']->owner->label);
        $this->assertSame('Uncle Tom Odhiambo', $slots['Vote of thanks']->owner->guest->name);
        $this->assertSame('DJ Sample Entertainment', $slots['Dance floor opens']->vendor->name);
        $this->assertSame(1, \App\Models\Conflict::where('kind', 'run_sheet_curfew')->count());

        // The rebuilt plan is what the pages show.
        $team = $this->actingAs($this->owner, 'sanctum')->getJson('/api/wedding-team')->json('data');
        $this->assertContains('MC', array_column($team['key_persons'], 'label'));
        $rooms = $this->actingAs($this->owner, 'sanctum')->getJson('/api/guest-stays/room-list?property=Lake%20Resort')->json('data.rooms');
        $this->assertSame(['Akinyi Achieng', 'Joy Kerubo', 'Wanjiku Mwangi'], $rooms[0]['guests']);
    }

    public function test_names_not_on_the_guest_list_are_left_out_unless_asked_and_nothing_is_added_twice(): void
    {
        $result = $this->confirm($this->upload('POINTERS'));
        $this->assertSame(['Uncle Tom Odhiambo', 'Grace'], $result['data']['unmatched']);
        $this->assertSame(4, WeddingRole::count());
        $this->assertSame(6, Guest::count());

        // The programme mentions Tom, who isn't a guest: his slot keeps his name.
        $this->confirm($this->upload('PROGRAMME'));
        $this->assertSame('With Uncle Tom Odhiambo', ScheduleItem::where('title', 'Vote of thanks')->value('description'));

        // Same programme again (a re-sent copy, so a new file): nothing new.
        $again = UploadedFile::fake()->createWithContent('programme-v2.pdf', "%PDF-1.4\n% PROGRAMME\n% copy\n%%EOF\n");
        $doc = $this->actingAs($this->owner, 'sanctum')->post('/api/documents', ['files' => [$again]], ['Accept' => 'application/json'])->json('data.0');
        $this->assertSame('Nothing new to add', $this->confirm($doc)['message']);
        $this->assertSame(5, ScheduleItem::count());
    }

    public function test_role_words_in_documents_map_to_team_roles(): void
    {
        $applier = app(PlanApplier::class);
        $this->assertSame(['bridal_party', 'Best man'], $applier->role('BEST MAN'));
        $this->assertSame(['bridal_party', 'Bridesmaid'], $applier->role('bridesmaid'));
        $this->assertSame(['lead_usher', null], $applier->role('Head Usher'));
        $this->assertSame(['mc', null], $applier->role('M.C.'));
        $this->assertSame(['prayer', null], $applier->role('Opening prayer – Rev.'));
        $this->assertSame(['committee', 'Treasurer'], $applier->role('Treasurer'));
        $this->assertSame(['custom', 'Shoe-hiding negotiator'], $applier->role('Shoe-hiding negotiator'));
    }

    public function test_a_slot_goes_to_the_role_the_document_gives_the_person(): void
    {
        $wanjiku = Guest::where('name', 'Wanjiku Mwangi')->first();
        WeddingRole::create(['guest_id' => $wanjiku->id, 'role' => 'bridal_party', 'title' => 'Bridesmaid']);

        app(PlanApplier::class)->apply(\App\Services\Documents\FieldNormaliser::normalise(['kind' => 'key_persons', 'plan' => [
            'people' => [['name' => 'Wanjiku', 'role_label' => 'Cake matron']],
            'slots' => [['start_time' => '16:30', 'title' => 'Cake cutting', 'person_name' => 'Wanjiku']],
        ]]), false);

        $this->assertSame('Cake matron', ScheduleItem::where('title', 'Cake cutting')->first()->owner->label);
    }
}
