<?php

namespace Tests\Feature;

use App\Exports\GuestsExport;
use App\Mail\EventRsvpConfirmation;
use App\Mail\InvitationEmail;
use App\Models\Event;
use App\Models\EventGuest;
use App\Models\Guest;
use App\Models\Invitation;
use App\Models\Setting;
use App\Models\User;
use App\Models\Wedding;
use App\Tenancy\CurrentWedding;
use Illuminate\Support\Facades\Mail;
use Maatwebsite\Excel\Facades\Excel;
use Tests\TestCase;

/**
 * A wedding is a series of events, each with its own guest list, answers,
 * invitations, designs, seating and check-in. The wedding day (the main
 * event) keeps the storage it always had.
 */
class PerEventGuestsTest extends TestCase
{
    private User $admin;

    private Event $ayie;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->create();
        $this->ayie = Event::create([
            'name' => 'Ayie', 'event_date' => '2026-11-14', 'visibility' => Event::VISIBILITY_INVITED,
            'dress_code' => 'Smart traditional', 'bring' => ['An envelope for the bride’s mother'],
        ]);
    }

    private function invite(Event $event, Guest ...$guests): void
    {
        $this->actingAs($this->admin, 'sanctum')
            ->postJson("/api/events/{$event->id}/guests", ['guest_ids' => collect($guests)->pluck('id')->all()])
            ->assertOk();
    }

    public function test_every_new_guest_is_invited_to_the_wedding_day(): void
    {
        $guest = Guest::factory()->create();

        $main = Event::main();
        $this->assertTrue($main->is_main);
        $this->assertTrue($guest->isInvitedTo($main));
        $this->assertFalse($guest->isInvitedTo($this->ayie));
    }

    public function test_inviting_to_an_event_brings_plus_ones_and_new_plus_ones_follow(): void
    {
        $guest = Guest::factory()->create(['plus_ones_allowed' => 2]);
        $partner = Guest::factory()->create(['parent_guest_id' => $guest->id]);

        $this->invite($this->ayie, $guest);

        $this->assertTrue($partner->isInvitedTo($this->ayie));
        $late = Guest::factory()->create(['parent_guest_id' => $guest->id]);
        $this->assertTrue($late->isInvitedTo($this->ayie), 'a plus-one added later joins their guest’s events');

        $this->actingAs($this->admin, 'sanctum')->getJson("/api/events/{$this->ayie->id}/guests")
            ->assertOk()
            ->assertJsonPath('data.counts.invited', 3)
            ->assertJsonPath('data.counts.pending', 3);

        $this->actingAs($this->admin, 'sanctum')
            ->deleteJson("/api/events/{$this->ayie->id}/guests", ['guest_ids' => [$guest->id]])
            ->assertOk()
            ->assertJsonPath('data.removed', 3);
    }

    public function test_the_guest_limit_applies_to_each_event(): void
    {
        Setting::updateOrCreate(['key' => 'guest_limit'], ['value' => '2']);
        [$a, $b] = Guest::factory()->count(2)->create();

        // The wedding day is full…
        $this->actingAs($this->admin, 'sanctum')->postJson('/api/guests', ['name' => 'Third'])->assertStatus(422);

        // …but the same two can go to the ayie too: the limit is per event, not per wedding.
        $this->invite($this->ayie, $a, $b);
        $this->assertSame(2, EventGuest::where('event_id', $this->ayie->id)->count());

        // Someone taken off the wedding day frees a place there, not at the ayie.
        $this->actingAs($this->admin, 'sanctum')->deleteJson('/api/events/'.Event::main()->id.'/guests', ['guest_ids' => [$b->id]])->assertOk();
        $this->actingAs($this->admin, 'sanctum')->postJson('/api/guests', ['name' => 'Third'])->assertCreated();
        $third = Guest::where('name', 'Third')->sole();
        $this->actingAs($this->admin, 'sanctum')
            ->postJson("/api/events/{$this->ayie->id}/guests", ['guest_ids' => [$third->id]])
            ->assertStatus(422)
            ->assertJsonPath('message', fn ($m) => str_contains($m, 'the Ayie list'));
    }

    public function test_a_guest_answers_for_each_event_they_are_invited_to(): void
    {
        Mail::fake();
        $guest = Guest::factory()->create(['email' => 'amina@example.com']);
        $partner = Guest::factory()->create(['parent_guest_id' => $guest->id]);
        $this->invite($this->ayie, $guest);
        $nyombo = Event::create(['name' => 'Nyombo', 'event_date' => '2026-11-28']);

        // Not invited to the nyombo: can't answer for it.
        $this->postJson("/api/guests/code/{$guest->unique_code}/rsvp", [
            'responses' => [['event_id' => $nyombo->id, 'attending' => true]],
        ])->assertStatus(422);

        $this->postJson("/api/guests/code/{$guest->unique_code}/rsvp", [
            'responses' => [
                ['event_id' => Event::main()->id, 'attending' => true],
                ['event_id' => $this->ayie->id, 'attending' => false, 'message' => 'Travelling that week'],
            ],
        ])->assertOk()->assertJsonCount(2, 'data.invited_events');

        // The wedding day's answer stays on the guest; the ayie's on its own row.
        $this->assertSame('confirmed', $guest->fresh()->rsvp_status);
        $this->assertSame('declined', $guest->attendanceFor($this->ayie)['rsvp_status']);
        $this->assertSame('Travelling that week', $guest->attendanceFor($this->ayie)['rsvp_message']);
        $this->assertSame('declined', $partner->attendanceFor($this->ayie)['rsvp_status'], 'plus-ones follow their guest');

        Mail::assertSent(EventRsvpConfirmation::class, fn ($mail) => $mail->hasTo('amina@example.com') && $mail->answers[0]['event']->is($this->ayie));
        $this->assertSame(2, $this->ayie->counts()['declined'], 'guest and plus-one both declined');
    }

    public function test_the_guest_site_shows_only_the_events_a_guest_is_invited_to(): void
    {
        $invited = Guest::factory()->create();
        $other = Guest::factory()->create();
        $this->invite($this->ayie, $invited);

        $events = collect($this->getJson("/api/guests/code/{$invited->unique_code}")->assertOk()->json('data.invited_events'))->keyBy('id');
        $this->assertEqualsCanonicalizing([Event::main()->id, $this->ayie->id], $events->keys()->all());
        $this->assertSame('Smart traditional', $events[$this->ayie->id]['dress_code']);
        $this->assertSame(
            [Event::main()->id],
            array_column($this->getJson("/api/guests/code/{$other->unique_code}")->json('data.invited_events'), 'id'),
        );

        // The public programme hides invited-only events, except from those invited.
        $names = fn ($code = null) => collect($this->getJson('/api/schedule/full'.($code ? "?code={$code}" : ''))->json('data'))->pluck('name')->all();
        $this->assertNotContains('Ayie', $names());
        $this->assertNotContains('Ayie', $names($other->unique_code));
        $this->assertContains('Ayie', $names($invited->unique_code));
    }

    public function test_each_event_has_its_own_invitation_design_and_page(): void
    {
        $guest = Guest::factory()->create();
        $this->invite($this->ayie, $guest);
        $main = Event::main();

        $this->actingAs($this->admin, 'sanctum')->putJson("/api/events/{$main->id}/designs/invitation", ['design' => '{"main":true}'])->assertOk();
        $this->actingAs($this->admin, 'sanctum')->putJson("/api/events/{$this->ayie->id}/designs/invitation", ['design' => '{"ayie":true}'])->assertOk();

        // The wedding day's design is still the invitation_theme setting everything else reads.
        $this->assertSame('{"main":true}', Setting::getValue('invitation_theme'));
        $this->assertDatabaseHas('invitation_designs', ['event_id' => $this->ayie->id, 'type' => 'invitation', 'design' => '{"ayie":true}']);
        $this->actingAs($this->admin, 'sanctum')->getJson("/api/events/{$this->ayie->id}/designs/save_the_date")->assertOk()->assertJsonPath('data.design', null);
        $this->actingAs($this->admin, 'sanctum')->getJson("/api/events/{$this->ayie->id}/designs/menu")->assertNotFound();

        Invitation::create(['guest_id' => $guest->id, 'event_id' => $this->ayie->id, 'status' => 'sent']);
        $this->getJson("/api/guests/code/{$guest->unique_code}/events/{$this->ayie->id}/invitation")
            ->assertOk()
            ->assertJsonPath('data.design', '{"ayie":true}')
            ->assertJsonPath('data.event.name', 'Ayie');
        $this->assertSame('opened', $guest->invitationFor($this->ayie)->status);
        $this->assertNull($guest->fresh()->invitation, 'the wedding day invitation is a separate one');

        $stranger = Guest::factory()->create();
        $this->getJson("/api/guests/code/{$stranger->unique_code}/events/{$this->ayie->id}/invitation")->assertNotFound();
    }

    public function test_invitations_are_sent_per_event(): void
    {
        Mail::fake();
        $guest = Guest::factory()->create(['email' => 'brian@example.com']);
        $notInvited = Guest::factory()->create(['email' => 'carol@example.com']);
        $this->invite($this->ayie, $guest);

        $this->actingAs($this->admin, 'sanctum')
            ->postJson("/api/invitations/{$notInvited->id}/send", ['event_id' => $this->ayie->id])
            ->assertStatus(422);
        $this->actingAs($this->admin, 'sanctum')
            ->postJson("/api/invitations/{$guest->id}/send", ['event_id' => $this->ayie->id])
            ->assertOk();

        Mail::assertSent(InvitationEmail::class, fn ($mail) => $mail->hasTo('brian@example.com')
            && $mail->event?->is($this->ayie)
            && str_contains($mail->subjectText, 'Ayie')
            && str_contains($mail->rsvpUrl, '?event='.$this->ayie->id));
        $this->assertSame('sent', $guest->invitationFor($this->ayie)->status);

        // Bulk sends skip guests who aren't on the event's list.
        $this->actingAs($this->admin, 'sanctum')
            ->postJson('/api/invitations/send-bulk', ['guest_ids' => [$guest->id, $notInvited->id], 'event_id' => $this->ayie->id])
            ->assertOk()
            ->assertJsonPath('data.sent_count', 1);
    }

    public function test_seating_and_check_in_are_per_event(): void
    {
        $guest = Guest::factory()->create(['qr_code' => 'QR-AYIE']);
        $this->invite($this->ayie, $guest);

        $table = $this->actingAs($this->admin, 'sanctum')
            ->postJson('/api/tables', ['name' => 'Elders', 'capacity' => 8, 'type' => 'round', 'event_id' => $this->ayie->id])
            ->assertCreated()->json('data');
        $this->actingAs($this->admin, 'sanctum')->postJson("/api/tables/{$table['id']}/assign", ['guest_id' => $guest->id])
            ->assertOk()->assertJsonPath('data.guests.0.id', $guest->id);

        $this->assertNull($guest->fresh()->table_id, 'the wedding day seat is untouched');
        $this->assertSame($table['id'], $guest->attendanceFor($this->ayie)['table_id']);
        $this->assertCount(0, $this->actingAs($this->admin, 'sanctum')->getJson('/api/tables')->json('data'), 'wedding day plan has no ayie tables');
        $this->assertCount(1, $this->actingAs($this->admin, 'sanctum')->getJson("/api/tables?event_id={$this->ayie->id}")->json('data'));

        $this->actingAs($this->admin, 'sanctum')->postJson('/api/checkin/scan', ['qr_code' => 'QR-AYIE', 'event_id' => $this->ayie->id])->assertOk();
        $this->actingAs($this->admin, 'sanctum')->postJson('/api/checkin/scan', ['qr_code' => 'QR-AYIE', 'event_id' => $this->ayie->id])->assertStatus(400);
        $this->assertNull($guest->fresh()->checked_in_at, 'checked in at the ayie, not the wedding day');
        $this->actingAs($this->admin, 'sanctum')->getJson("/api/checkin/guests?event_id={$this->ayie->id}")->assertJsonPath('data.0.table_name', 'Elders');
    }

    public function test_the_wedding_day_cannot_be_deleted_but_other_events_can(): void
    {
        Guest::factory()->create();

        $this->actingAs($this->admin, 'sanctum')->deleteJson('/api/schedule/events/'.Event::main()->id)->assertStatus(422);
        $this->actingAs($this->admin, 'sanctum')->deleteJson("/api/schedule/events/{$this->ayie->id}")->assertOk();
    }

    public function test_merging_duplicates_keeps_every_event_invitation(): void
    {
        $keep = Guest::factory()->create(['name' => 'Dalmas Otieno']);
        $dupe = Guest::factory()->create(['name' => 'Dalmas  Otieno']);
        $this->invite($this->ayie, $dupe);
        $dupe->updateAttendanceFor($this->ayie, ['rsvp_status' => 'confirmed', 'role' => 'jagam']);

        $this->actingAs($this->admin, 'sanctum')->postJson('/api/guests/merge', ['keep_id' => $keep->id, 'merge_ids' => [$dupe->id]])->assertOk();

        $this->assertSame('confirmed', $keep->attendanceFor($this->ayie)['rsvp_status']);
        $this->assertSame('jagam', $keep->attendanceFor($this->ayie)['role']);
        $this->assertSame(1, EventGuest::where('guest_id', $keep->id)->where('event_id', Event::main()->id)->count());
    }

    public function test_the_export_has_a_column_per_event(): void
    {
        Excel::fake();
        $guest = Guest::factory()->create(['name' => 'Esther']);
        Guest::factory()->create(['name' => 'Felix']);
        $this->invite($this->ayie, $guest);
        $guest->updateAttendanceFor($this->ayie, ['rsvp_status' => 'confirmed']);

        $this->actingAs($this->admin, 'sanctum')->get('/api/export/guests')->assertOk();

        Excel::assertDownloaded('guest-list.xlsx', function (GuestsExport $export) {
            $this->assertSame('Ayie', last($export->headings()));
            $rows = $export->collection()->keyBy('name')->map(fn ($g) => last($export->map($g)));

            return $rows['Esther'] === 'confirmed' && $rows['Felix'] === '—';
        });
    }

    public function test_browsing_the_site_does_not_use_up_a_guests_invitation_requests(): void
    {
        $guest = Guest::factory()->create();
        $this->invite($this->ayie, $guest);

        // A guest opening a few pages: each loads the site's settings several times.
        foreach (range(1, 40) as $_) {
            $this->getJson('/api/public/settings');
        }

        $this->getJson("/api/guests/code/{$guest->unique_code}/events/{$this->ayie->id}/invitation")->assertOk();
    }

    public function test_another_weddings_events_and_guests_are_out_of_reach(): void
    {
        $other = Wedding::factory()->create();
        [$theirEvent, $theirGuest] = CurrentWedding::run($other, fn () => [
            Event::create(['name' => 'Their ruracio', 'event_date' => '2026-12-01']),
            Guest::factory()->create(),
        ]);
        $ours = Guest::factory()->create();

        $this->actingAs($this->admin, 'sanctum')->getJson("/api/events/{$theirEvent->id}/guests")->assertNotFound();
        $this->actingAs($this->admin, 'sanctum')->postJson("/api/events/{$theirEvent->id}/guests", ['guest_ids' => [$ours->id]])->assertNotFound();
        $this->actingAs($this->admin, 'sanctum')->postJson("/api/events/{$this->ayie->id}/guests", ['guest_ids' => [$theirGuest->id]])->assertStatus(422);
        $this->actingAs($this->admin, 'sanctum')->putJson("/api/events/{$theirEvent->id}/designs/invitation", ['design' => '{}'])->assertNotFound();
        $this->getJson("/api/guests/code/{$theirGuest->unique_code}/events/{$this->ayie->id}/invitation")->assertNotFound();
        $this->assertSame(0, CurrentWedding::run($other, fn () => EventGuest::where('event_id', $theirEvent->id)->count()));
    }
}
