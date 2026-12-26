<?php

namespace Tests\Feature;

use App\Mail\ErasureRequested;
use App\Mail\RetentionNotice;
use App\Models\BudgetItem;
use App\Models\BudgetPayment;
use App\Models\Document;
use App\Models\Event;
use App\Models\Guest;
use App\Models\GuestbookEntry;
use App\Models\User;
use App\Models\WeddingRole;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Okjt\Kit\Console\AuditLog;
use Okjt\Kit\Privacy\ErasureRequest;
use Tests\TestCase;

/**
 * Plan §4.11 and the Retention (L7) schedule: guests' personal data is
 * cleared 30 days after the last event (owners warned 14 days before),
 * booking and payment records go after 6 years, uploaded files can be
 * deleted in one tap keeping what was read, and a request to delete
 * someone's data is finished within 14 days. People are made up.
 */
class PrivacyTest extends TestCase
{
    private User $owner;

    private Guest $guest;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        Storage::fake('local');
        $this->owner = User::factory()->create(['email' => 'owner@example.com']);
        $this->wedding->update(['event_date' => '2026-12-12']);
        Event::factory()->create(['name' => 'Reception', 'event_date' => '2026-12-12', 'is_main' => true]);
        Event::factory()->create(['name' => 'Ruracio', 'event_date' => '2026-12-19']);

        $this->guest = Guest::factory()->create(['name' => 'Akinyi Achieng', 'email' => 'akinyi@example.com', 'phone' => '0712000111', 'rsvp_message' => 'So happy for you!', 'dietary_notes' => 'No nuts']);
        $this->guest->update(['name' => 'Akinyi A. Achieng']); // leaves a history row with the old values
        DB::table('guest_travel_details')->insert(['guest_id' => $this->guest->id, 'wedding_id' => $this->wedding->id, 'hotel_name' => 'Lake Resort', 'ticket_file_path' => 'tickets/akinyi.pdf', 'created_at' => now(), 'updated_at' => now()]);
        Storage::disk('local')->put('tickets/akinyi.pdf', 'pdf');
        GuestbookEntry::create(['guest_name' => 'Akinyi Achieng', 'message' => 'Congratulations!', 'is_approved' => true]);
        WeddingRole::create(['guest_id' => $this->guest->id, 'role' => 'mc', 'notes' => 'Call her on 0712000111']);
        $item = BudgetItem::factory()->create(['name' => 'Venue', 'estimated' => 100000]);
        $item->payments()->create(['amount' => 30000, 'paid_on' => '2026-10-01', 'method' => 'mpesa', 'reference' => 'TKA1']);
    }

    private function run_(string $date): void
    {
        $this->travelTo($date);
        $this->artisan('naoa:retention')->assertSuccessful();
        $this->artisan('okjt:retention')->assertSuccessful();
    }

    public function test_dates_follow_the_last_event_and_owners_are_warned_first(): void
    {
        $privacy = $this->actingAs($this->owner, 'sanctum')->getJson('/api/privacy')->assertOk()->json('data');
        $this->assertSame('2026-12-19', $privacy['last_event'], 'the ruracio is after the wedding day');
        $this->assertSame('2027-01-18', $privacy['guest_data_deleted_on']);
        $this->assertSame('2032-12-19', $privacy['financial_records_deleted_on']);

        $this->run_('2027-01-03');
        Mail::assertNothingSent();
        $this->run_('2027-01-04');
        Mail::assertSent(RetentionNotice::class, fn ($m) => $m->hasTo('owner@example.com') && $m->deletedOn === '18 January 2027');
        $this->run_('2027-01-05');
        Mail::assertSent(RetentionNotice::class, 1);
        $this->assertSame('Akinyi A. Achieng', $this->guest->fresh()->name, 'nothing is cleared before the day');
    }

    public function test_guest_data_is_cleared_on_the_day_and_the_money_records_stay(): void
    {
        $this->run_('2027-01-18');

        $guest = Guest::withTrashed()->find($this->guest->id);
        $this->assertSame("Guest {$guest->id}", $guest->name);
        $this->assertNull($guest->email);
        $this->assertNull($guest->phone);
        $this->assertNull($guest->rsvp_message);
        $this->assertNull($guest->dietary_notes);
        $this->assertSame(0, DB::table('guest_travel_details')->count());
        Storage::disk('local')->assertMissing('tickets/akinyi.pdf');
        $this->assertSame(0, GuestbookEntry::count());
        $this->assertNull(WeddingRole::sole()->notes);
        $this->assertSame('mc', WeddingRole::sole()->role, 'the plan still adds up');

        // No copy of the old values is left in the change history.
        $history = DB::table('revisions')->where('subject_type', Guest::class)->get();
        $this->assertCount(0, $history);
        $this->assertStringNotContainsString('Akinyi', DB::table('revisions')->get()->toJson());

        $this->assertSame(1, BudgetPayment::count(), 'payment records are kept for 6 years');
        $this->assertNotNull($this->wedding->fresh()->guest_data_purged_at);
    }

    public function test_financial_records_and_their_files_go_after_six_years(): void
    {
        Storage::disk('local')->put('documents/invoice.pdf', 'pdf');
        Document::create(['disk' => 'local', 'path' => 'documents/invoice.pdf', 'original_name' => 'invoice.pdf', 'mime' => 'application/pdf', 'size' => 3, 'sha256' => str_repeat('a', 64), 'status' => 'confirmed']);

        $this->run_('2032-12-18');
        $this->assertSame(1, BudgetPayment::count());
        $this->run_('2032-12-19');
        $this->assertSame(0, BudgetPayment::count());
        $this->assertSame(0, Document::count());
        Storage::disk('local')->assertMissing('documents/invoice.pdf');
        $this->assertSame(1, BudgetItem::count(), 'budget lines stay as plain estimates');
        $this->assertNotNull($this->wedding->fresh()->financial_purged_at);
    }

    public function test_uploaded_files_can_be_deleted_in_one_tap_keeping_what_was_read(): void
    {
        Storage::disk('local')->put('documents/a.pdf', 'a');
        Storage::disk('local')->put('documents/b.pdf', 'b');
        $done = Document::create(['disk' => 'local', 'path' => 'documents/a.pdf', 'original_name' => 'a.pdf', 'mime' => 'application/pdf', 'size' => 1, 'sha256' => str_repeat('a', 64), 'status' => 'confirmed']);
        $pending = Document::create(['disk' => 'local', 'path' => 'documents/b.pdf', 'original_name' => 'b.pdf', 'mime' => 'application/pdf', 'size' => 1, 'sha256' => str_repeat('b', 64), 'status' => 'needs_review']);

        $this->actingAs($this->owner, 'sanctum')->postJson('/api/privacy/documents/delete-files')->assertOk()->assertJsonPath('data.deleted', 1);
        Storage::disk('local')->assertMissing('documents/a.pdf');
        Storage::disk('local')->assertExists('documents/b.pdf'); // still being reviewed: keeps its file
        $this->assertNotNull($done->fresh()->file_deleted_at);
        $this->assertSame('confirmed', $done->fresh()->status);
        $this->actingAs($this->owner, 'sanctum')->get("/api/documents/{$done->id}/file")->assertStatus(410);
        $this->actingAs($this->owner, 'sanctum')->deleteJson("/api/documents/{$pending->id}/file")->assertUnprocessable();

        // Only owners.
        $editor = User::factory()->create(['role' => 'editor']);
        $this->actingAs($editor, 'sanctum')->postJson('/api/privacy/documents/delete-files')->assertForbidden();
        $this->actingAs($editor, 'sanctum')->getJson('/api/privacy')->assertForbidden();
    }

    public function test_a_guest_asks_to_be_deleted_and_the_couple_erases_or_it_happens_at_the_deadline(): void
    {
        $this->travelTo('2026-11-20 10:00');
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/erasure-requests', ['name' => 'Akinyi Achieng', 'email' => 'akinyi@example.com', 'details' => 'Please remove my details.'])
            ->assertCreated()->assertJsonPath('data.due_at', '2026-12-04');
        $request = ErasureRequest::sole();
        $this->assertSame((string) $this->guest->id, $request->subject_id, 'matched by email');
        $this->assertSame($this->wedding->id, (int) $request->workspace_id);
        Mail::assertSent(ErasureRequested::class, fn ($m) => $m->hasTo('owner@example.com'));

        $this->actingAs($this->owner, 'sanctum')->postJson("/api/privacy/erasure-requests/{$request->id}/complete", ['action' => 'erase'])
            ->assertOk()->assertJsonPath('data.status', 'done')->assertJsonPath('data.outcome', 'Their guest details were deleted.');
        $this->assertNull($this->guest->fresh()->email);
        $this->assertSame(['privacy.erased', '#'.$request->id], [AuditLog::query()->latest('id')->value('action'), AuditLog::query()->latest('id')->value('subject_label')]);
        $this->assertSame(0, GuestbookEntry::count(), 'their guestbook message, found by name, is gone');
        $this->assertSame(1, BudgetPayment::count());

        // A second request nobody deals with is completed automatically at its deadline.
        $other = Guest::factory()->create(['name' => 'Joy Kerubo', 'email' => 'joy@example.com', 'phone' => '0722333444']);
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/erasure-requests', ['name' => 'Joy Kerubo', 'phone' => '0722333444'])->assertCreated();
        $this->run_('2026-12-03 23:00');
        $this->assertSame('joy@example.com', $other->fresh()->email);
        $this->run_('2026-12-04 10:01');
        $this->assertNull($other->fresh()->email);
        $this->assertSame(['done', 'Completed automatically at the deadline. Their guest details were deleted.'], [ErasureRequest::latest('id')->first()->status, ErasureRequest::latest('id')->first()->outcome]);

        // Declining needs a reason.
        $third = ErasureRequest::create(['name' => 'Someone', 'due_at' => now()->addDays(14)]);
        $this->actingAs($this->owner, 'sanctum')->postJson("/api/privacy/erasure-requests/{$third->id}/complete", ['action' => 'decline'])->assertUnprocessable();
        $this->actingAs($this->owner, 'sanctum')->postJson("/api/privacy/erasure-requests/{$third->id}/complete", ['action' => 'decline', 'outcome' => 'Not one of our guests; we hold nothing about them.'])->assertOk()->assertJsonPath('data.status', 'declined');
    }

    public function test_a_wedding_without_a_date_is_never_cleared_and_other_weddings_are_untouched(): void
    {
        $this->wedding->update(['event_date' => null]);
        Event::query()->delete();
        $this->run_('2040-01-01');
        $this->assertSame('Akinyi A. Achieng', $this->guest->fresh()->name);
    }

    public function test_requests_made_before_the_kit_are_copied_into_its_table(): void
    {
        $migration = require database_path('migrations/2026_11_25_000001_move_erasure_requests_to_the_kit.php');
        $migration->down();
        DB::table('erasure_requests')->insert([
            ['wedding_id' => $this->wedding->id, 'guest_id' => $this->guest->id, 'name' => 'Akinyi Achieng', 'email' => 'akinyi@example.com', 'phone' => null, 'details' => 'Please remove me',
                'status' => 'received', 'due_at' => '2026-12-04 10:00:00', 'completed_at' => null, 'handled_by' => null, 'outcome' => null, 'created_at' => '2026-11-20 10:00:00', 'updated_at' => '2026-11-20 10:00:00'],
            ['wedding_id' => $this->wedding->id, 'guest_id' => null, 'name' => 'Someone', 'email' => null, 'phone' => '0700000000', 'details' => null,
                'status' => 'declined', 'due_at' => '2026-11-01 10:00:00', 'completed_at' => '2026-10-25 09:00:00', 'handled_by' => $this->owner->id, 'outcome' => 'Not a guest', 'created_at' => '2026-10-18 10:00:00', 'updated_at' => '2026-10-25 09:00:00'],
        ]);

        $migration->up();

        $this->assertFalse(\Illuminate\Support\Facades\Schema::hasTable('erasure_requests'));
        $rows = ErasureRequest::query()->orderBy('id')->get();
        $this->assertSame([[(string) $this->guest->id, 'received', '2026-12-04 10:00:00'], [null, 'declined', '2026-11-01 10:00:00']],
            $rows->map(fn ($r) => [$r->subject_id, $r->status, $r->due_at->format('Y-m-d H:i:s')])->all());
        $this->assertSame(['Not a guest', $this->owner->id], [$rows[1]->outcome, (int) $rows[1]->handled_by]);
    }

    public function test_another_weddings_owner_cannot_see_or_handle_a_request(): void
    {
        $request = ErasureRequest::create(['name' => 'Akinyi Achieng', 'email' => 'akinyi@example.com']);
        $other = \App\Models\Wedding::factory()->create();
        $request->forceFill(['workspace_id' => $other->id])->save();

        $this->actingAs($this->owner, 'sanctum')->postJson("/api/privacy/erasure-requests/{$request->id}/complete", ['action' => 'erase'])->assertNotFound();
        $this->assertSame('received', $request->fresh()->status);
    }
}
