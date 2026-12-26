<?php

namespace Tests\Feature;

use App\Events\GuestCheckedIn;
use App\Events\PageContentUpdated;
use App\Mail\FlightStatusNotification;
use App\Models\Guest;
use App\Models\GuestTravelDetail;
use App\Models\PageContent;
use App\Models\Setting;
use App\Models\User;
use App\Models\Wedding;
use App\Services\FlightService;
use App\Support\WeddingInfo;
use App\Tenancy\CurrentWedding;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/**
 * Everything around a wedding's data keeps to that wedding too: its files,
 * its live updates, queued work, scheduled checks and the emails it sends.
 */
class WeddingServicesTest extends TestCase
{
    public function test_uploads_are_kept_in_the_weddings_own_folder(): void
    {
        Storage::fake('public');
        $owner = User::factory()->create();

        $url = $this->actingAs($owner, 'sanctum')
            ->postJson('/api/upload', ['image' => UploadedFile::fake()->image('hero.jpg')])
            ->assertOk()
            ->json('data.url');

        $this->assertStringStartsWith("/storage/weddings/{$this->wedding->id}/uploads/", $url);
        Storage::disk('public')->assertExists(substr($url, strlen('/storage/')));
    }

    public function test_an_uploaded_picture_is_named_by_its_content(): void
    {
        Storage::fake('public');
        $picture = UploadedFile::fake()->image('hero.png');

        $url = $this->actingAs(User::factory()->create(), 'sanctum')
            ->postJson('/api/upload', ['image' => new UploadedFile($picture->getRealPath(), 'hero.txt', 'image/png', null, true)])
            ->assertOk()
            ->json('data.url');

        $this->assertStringEndsWith('.png', $url);
        Storage::disk('public')->assertExists(substr($url, strlen('/storage/')));
    }

    public function test_live_updates_broadcast_on_the_weddings_own_channels(): void
    {
        $content = PageContent::create(['section_key' => 'home_hero', 'content' => ['title' => 'Hi']]);
        $guest = Guest::factory()->create();

        $this->assertSame("content-updates.{$this->wedding->slug}", (new PageContentUpdated($content))->broadcastOn()[0]->name);
        // Check-ins name guests: a private channel only the wedding's people may join.
        $this->assertSame("private-wedding.{$this->wedding->id}.guest-tracker", (new GuestCheckedIn($guest))->broadcastOn()[0]->name);
    }

    public function test_queued_work_runs_inside_the_wedding_it_was_queued_in(): void
    {
        config(['queue.default' => 'database']);
        $id = $this->wedding->id;

        dispatch(function () {
            Cache::put('ran-in-wedding', CurrentWedding::id());
        });
        CurrentWedding::set(null);

        $this->artisan('queue:work', ['--once' => true, '--stop-when-empty' => true])->assertSuccessful();

        $this->assertSame($id, Cache::get('ran-in-wedding'));
        $this->assertNull(CurrentWedding::id());
    }

    public function test_flight_updates_go_to_the_guest_only_in_each_wedding(): void
    {
        Mail::fake();
        $this->mock(FlightService::class)->shouldReceive('lookupFlight')->andReturn(['status' => 'cancelled']);

        $owner = User::factory()->create(['email' => 'ours@example.com']);
        $this->travelling('KQ100', 'wanjiru@example.com');
        $this->travelling('KQ200', null); // no email: nobody to tell

        $other = Wedding::factory()->create();
        CurrentWedding::run($other, function () {
            Setting::create(['key' => 'admin_email', 'value' => 'planner@theirs.example']);
            $this->travelling('BA200', 'otieno@example.com');
        });
        CurrentWedding::set(null);

        $this->artisan('flights:check-status')->assertSuccessful();

        Mail::assertSent(FlightStatusNotification::class, 2);
        Mail::assertSent(FlightStatusNotification::class, fn ($mail) => $mail->flightNumber === 'KQ100' && $mail->hasTo('wanjiru@example.com') && count($mail->to) === 1);
        Mail::assertSent(FlightStatusNotification::class, fn ($mail) => $mail->flightNumber === 'BA200' && $mail->hasTo('otieno@example.com') && count($mail->to) === 1);
        foreach ([$owner->email, 'planner@theirs.example', 'couple@example.com'] as $notGuest) {
            Mail::assertNotSent(FlightStatusNotification::class, fn ($mail) => $mail->hasTo($notGuest));
        }
    }

    public function test_emails_name_the_wedding_and_link_to_its_own_site(): void
    {
        config(['app.frontend_url' => 'https://naoa.example']);

        $this->assertSame($this->wedding->name, WeddingInfo::coupleNames());
        $this->assertSame("https://naoa.example/w/{$this->wedding->slug}", WeddingInfo::siteUrl());
        $this->assertSame("https://naoa.example/w/{$this->wedding->slug}/admin/dashboard/enquiries", WeddingInfo::adminUrl('/enquiries'));

        Setting::create(['key' => 'bride_name', 'value' => 'Amina']);
        Setting::create(['key' => 'groom_name', 'value' => 'Tom']);
        Setting::create(['key' => 'public_url', 'value' => 'https://amina-and-tom.com/']);

        $this->assertSame('Amina & Tom', WeddingInfo::coupleNames());
        $this->assertSame('A & T', WeddingInfo::initials());
        $this->assertSame('https://amina-and-tom.com', WeddingInfo::siteUrl());
    }

    private function travelling(string $flight, ?string $email = 'guest@example.com'): GuestTravelDetail
    {
        return GuestTravelDetail::create([
            'guest_id' => Guest::factory()->create(['rsvp_status' => 'confirmed', 'email' => $email])->id,
            'flight_number' => $flight,
        ]);
    }
}
