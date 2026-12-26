<?php

namespace Tests\Feature;

use App\Mail\PhotoRemovalRequested;
use App\Models\GalleryItem;
use App\Models\PhotoRemovalRequest;
use App\Models\Revision;
use App\Models\User;
use App\Services\Privacy\GuestEraser;
use App\Services\WeddingEraser;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/**
 * Plan §4.10 (research L6): a guest confirms the people shown are happy for
 * a photo to be shared; photos showing children stay hidden until the
 * couple approves them; "remove this photo of me / my child" hides a photo
 * at once and is settled within 14 days (removed automatically if not).
 * Names are made up.
 */
class PhotoRulesTest extends TestCase
{
    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
        Mail::fake();
        $this->owner = User::factory()->create(['email' => 'owner@example.com']);
    }

    private function upload(array $body)
    {
        $this->app['auth']->forgetGuards();

        return $this->postJson('/api/gallery/guest-upload', $body + ['image' => UploadedFile::fake()->image('dance.jpg', 600, 400), 'guest_name' => 'Kevin Omondi']);
    }

    private function ask(int $photo, array $body = ['name' => 'Joy Kerubo', 'relation' => 'me'])
    {
        $this->app['auth']->forgetGuards();

        return $this->postJson("/api/gallery/{$photo}/removal-request", $body);
    }

    private function publicGallery(): array
    {
        $this->app['auth']->forgetGuards();

        return array_column($this->getJson('/api/gallery')->assertOk()->json('data'), 'id');
    }

    public function test_an_upload_needs_consent_and_photos_of_children_wait_for_the_couple(): void
    {
        $this->upload(['shows_children' => false])->assertUnprocessable()->assertJsonValidationErrors('consent');

        $adults = $this->upload(['consent' => true, 'shows_children' => false])->assertCreated()->json('data');
        $kids = $this->upload(['consent' => true, 'shows_children' => true])->assertCreated()->assertJsonPath('message', 'Thank you! Photos with children appear once the couple has approved them.')->json('data');

        $this->assertNotNull(GalleryItem::find($adults['id'])->consent_at);
        $this->assertSame([$adults['id']], $this->publicGallery(), 'the photo with children is hidden');
        $this->assertSame('awaiting_approval', GalleryItem::find($kids['id'])->hidden_reason);

        // The couple shows it: that is the approval.
        $this->actingAs($this->owner, 'sanctum')->putJson("/api/gallery/{$kids['id']}", ['is_visible' => true])->assertOk();
        $this->assertNotNull(GalleryItem::find($kids['id'])->approved_at);
        $this->assertNull(GalleryItem::find($kids['id'])->hidden_reason);
        $this->assertContains($kids['id'], $this->publicGallery());
    }

    public function test_a_removal_request_hides_the_photo_at_once_and_the_couple_settles_it(): void
    {
        $photo = $this->upload(['consent' => true, 'shows_children' => false])->json('data');
        $this->app['auth']->forgetGuards();
        $this->postJson("/api/gallery/{$photo['id']}/removal-request", ['name' => 'Joy Kerubo', 'relation' => 'my_child', 'contact' => '0722333444', 'reason' => 'My daughter is in this photo.'])
            ->assertCreated()->assertJsonPath('data.hidden', true);
        $this->assertSame([], $this->publicGallery(), 'hidden immediately, before anyone looks');
        Mail::assertSent(PhotoRemovalRequested::class, fn ($m) => $m->hasTo('owner@example.com'));

        // It can't simply be shown again while the request is open.
        $this->actingAs($this->owner, 'sanctum')->putJson("/api/gallery/{$photo['id']}", ['is_visible' => true])->assertUnprocessable();

        $request = PhotoRemovalRequest::sole();
        $list = $this->actingAs($this->owner, 'sanctum')->getJson('/api/gallery/removal-requests')->assertOk()->json('data');
        $this->assertSame('Joy Kerubo', $list[0]['name']);

        $path = substr(GalleryItem::find($photo['id'])->image_url, strlen('/storage/'));
        Storage::disk('public')->assertExists($path);
        $this->actingAs($this->owner, 'sanctum')->postJson("/api/gallery/removal-requests/{$request->id}/resolve", ['action' => 'remove'])->assertOk()->assertJsonPath('data.status', 'removed');
        $this->assertNull(GalleryItem::find($photo['id']));
        Storage::disk('public')->assertMissing($path);
    }

    public function test_putting_a_photo_back_needs_a_reason(): void
    {
        $photo = $this->upload(['consent' => true, 'shows_children' => false])->json('data');
        $this->ask($photo['id'], ['name' => 'Someone', 'relation' => 'me'])->assertCreated();
        $request = PhotoRemovalRequest::sole();

        $this->actingAs($this->owner, 'sanctum')->postJson("/api/gallery/removal-requests/{$request->id}/resolve", ['action' => 'keep'])->assertUnprocessable();
        $this->actingAs($this->owner, 'sanctum')->postJson("/api/gallery/removal-requests/{$request->id}/resolve", ['action' => 'keep', 'outcome' => 'They are not in this photo.'])->assertOk()->assertJsonPath('data.status', 'kept');

        $this->assertSame([$photo['id']], $this->publicGallery());
        $this->assertNull(GalleryItem::find($photo['id'])->hidden_reason);
    }

    public function test_an_unsettled_request_removes_the_photo_at_the_deadline(): void
    {
        $this->travelTo('2026-11-20 10:00');
        $photo = $this->upload(['consent' => true, 'shows_children' => false])->json('data');
        $this->app['auth']->forgetGuards();
        $this->postJson("/api/gallery/{$photo['id']}/removal-request", ['name' => 'Joy Kerubo', 'relation' => 'me'])->assertCreated()->assertJsonPath('data.due_at', '2026-12-04');

        $this->travelTo('2026-12-04 09:00');
        $this->artisan('naoa:retention')->assertSuccessful();
        $this->assertNotNull(GalleryItem::find($photo['id']));
        $this->travelTo('2026-12-04 10:01');
        $this->artisan('naoa:retention')->assertSuccessful();
        $this->assertNull(GalleryItem::find($photo['id']));
        $this->assertSame('removed', PhotoRemovalRequest::sole()->status);
    }

    public function test_viewers_cannot_settle_requests(): void
    {
        $photo = $this->upload(['consent' => true, 'shows_children' => false])->json('data');
        $this->app['auth']->forgetGuards();
        $this->postJson("/api/gallery/{$photo['id']}/removal-request", ['name' => 'Joy', 'relation' => 'me'])->assertCreated();
        $viewer = User::factory()->create(['role' => 'viewer']);
        $this->actingAs($viewer, 'sanctum')->postJson('/api/gallery/removal-requests/'.PhotoRemovalRequest::sole()->id.'/resolve', ['action' => 'remove'])->assertForbidden();
    }

    public function test_only_the_weddings_team_sees_hidden_photos_and_why(): void
    {
        $this->upload(['consent' => true, 'shows_children' => true])->assertCreated()->assertJsonMissingPath('data.shows_children');
        $shown = $this->upload(['consent' => true, 'shows_children' => false])->json('data.id');

        $this->app['auth']->forgetGuards();
        $public = $this->getJson('/api/gallery')->assertOk()->json('data');
        $this->assertSame([$shown], array_column($public, 'id'));
        foreach (GalleryItem::TEAM_ONLY as $field) {
            $this->assertArrayNotHasKey($field, $public[0]);
        }

        // Someone with a Naoa account who isn't on this wedding is a visitor here.
        $outsider = User::factory()->create();
        $outsider->weddings()->detach($this->wedding);
        $this->assertCount(1, $this->actingAs($outsider->fresh(), 'sanctum')->getJson('/api/gallery')->json('data'));
        $this->app['auth']->forgetGuards();
        $this->assertCount(2, $this->actingAs($this->owner, 'sanctum')->getJson('/api/gallery')->json('data'));
    }

    public function test_nobody_can_ask_about_a_photo_the_couple_hid_themselves(): void
    {
        $hidden = GalleryItem::factory()->create(['is_visible' => false]);
        $this->ask($hidden->id)->assertNotFound();
        $this->assertSame(0, PhotoRemovalRequest::count(), 'so putting it back can never publish it');
    }

    public function test_a_photo_two_people_asked_about_stays_hidden_until_both_are_settled(): void
    {
        $photo = $this->upload(['consent' => true, 'shows_children' => false])->json('data.id');
        $this->ask($photo)->assertCreated();
        $this->ask($photo, ['name' => 'Otieno Were', 'relation' => 'me'])->assertCreated();
        [$first, $second] = PhotoRemovalRequest::orderBy('id')->get();

        $keep = fn ($r) => $this->actingAs($this->owner, 'sanctum')->postJson("/api/gallery/removal-requests/{$r->id}/resolve", ['action' => 'keep', 'outcome' => 'Not them.'])->assertOk();
        $keep($first);
        $this->assertSame([], $this->publicGallery());
        $keep($second);
        $this->assertSame([$photo], $this->publicGallery());
    }

    public function test_version_history_cannot_bring_back_a_photo_someone_asked_to_have_removed(): void
    {
        $photo = GalleryItem::find($this->upload(['consent' => true, 'shows_children' => false])->json('data.id'));
        $this->ask($photo->id)->assertCreated();

        Revision::where('subject_id', $photo->id)->where('action', 'created')->sole()->restoreVersion();
        $this->assertSame([], $this->publicGallery());

        $this->actingAs($this->owner, 'sanctum')->deleteJson("/api/gallery/{$photo->id}")->assertOk();
        $this->assertSame(PhotoRemovalRequest::REMOVED, PhotoRemovalRequest::sole()->status, 'deleting the photo settles the request');
        $this->assertSame(0, Revision::where('subject_type', GalleryItem::class)->where('subject_id', $photo->id)->count());
    }

    public function test_who_asked_is_forgotten_after_a_while_and_when_they_ask(): void
    {
        $this->travelTo('2026-11-20 10:00');
        $ask = fn (string $name, string $contact) => $this->ask($this->upload(['consent' => true, 'shows_children' => false])->json('data.id'), ['name' => $name, 'relation' => 'me', 'contact' => $contact, 'reason' => 'Private'])->assertCreated();
        $ask('Joy Kerubo', '0722333444');
        PhotoRemovalRequest::query()->update(['status' => PhotoRemovalRequest::KEPT, 'resolved_at' => now(), 'outcome' => 'Not Joy.']);

        $this->travelTo('2026-12-19 10:00');
        $this->artisan('naoa:retention');
        $this->assertSame('Joy Kerubo', PhotoRemovalRequest::sole()->name);
        $this->travelTo('2026-12-20 10:01');
        $this->artisan('naoa:retention');
        $this->assertSame(['Someone', null, null, null], array_values(PhotoRemovalRequest::sole()->only(['name', 'contact', 'reason', 'outcome'])));

        $ask('Otieno Were', 'otieno@example.com');
        app(GuestEraser::class)->erasePerson($this->wedding->id, null, 'O. Were', 'otieno@example.com');
        $this->assertDatabaseMissing('photo_removal_requests', ['name' => 'Otieno Were']);
        $this->assertSame(PhotoRemovalRequest::OPEN, PhotoRemovalRequest::latest('id')->first()->status, 'the photo is still to be settled');
    }

    public function test_clearing_guest_details_takes_the_names_off_their_photos(): void
    {
        $id = $this->upload(['consent' => true, 'shows_children' => false])->json('data.id');
        GalleryItem::factory()->create(['uploaded_by' => 'The couple', 'is_guest_upload' => false]);
        app(GuestEraser::class)->erasePerson($this->wedding->id, null, 'Someone Else', null);
        $this->assertSame('Kevin Omondi', GalleryItem::find($id)->uploaded_by);

        app(GuestEraser::class)->eraseWedding($this->wedding->id);
        $this->assertSame('Guest', GalleryItem::find($id)->uploaded_by);
        $this->assertDatabaseHas('gallery_items', ['uploaded_by' => 'The couple']);
        $this->assertDatabaseMissing('revisions', ['subject_type' => GalleryItem::class]);
    }

    public function test_deleting_a_wedding_deletes_its_requests(): void
    {
        $this->ask($this->upload(['consent' => true, 'shows_children' => false])->json('data.id'))->assertCreated();
        app(WeddingEraser::class)->erase($this->wedding);
        $this->assertDatabaseCount('photo_removal_requests', 0);
    }

    public function test_the_email_says_whose_photo_it_is_and_by_when(): void
    {
        $photo = $this->upload(['consent' => true, 'shows_children' => false])->json('data.id');
        $this->ask($photo, ['name' => 'Joy Kerubo', 'relation' => 'my_child'])->assertCreated();
        (new PhotoRemovalRequested($this->wedding, PhotoRemovalRequest::sole()))
            ->assertSeeInHtml('Joy Kerubo asked for a photo of their child to be taken down')
            ->assertSeeInHtml(now()->addDays(14)->format('j F Y'))
            ->assertSeeInHtml('/admin/dashboard/gallery');
    }
}
