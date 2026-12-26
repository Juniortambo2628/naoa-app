<?php

namespace Tests\Feature;

use App\Mail\AdminRSVPNotification;
use App\Models\Guest;
use App\Models\Setting;
use App\Models\Song;
use App\Models\SongRequest;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/** Songs to pick from, and asking for one that isn't in the list. */
class SongListTest extends TestCase
{
    use RefreshDatabase;

    private function listOf(string ...$lines): void
    {
        $file = tempnam(sys_get_temp_dir(), 'songs');
        file_put_contents($file, gzencode(implode("\n", $lines)."\n"));
        Song::loadList($file);
        unlink($file);
    }

    private function titles(string $typed): array
    {
        return array_column($this->getJson('/api/songs/search?'.http_build_query(['query' => $typed]))->assertOk()->json('data.songs'), 'title');
    }

    public function test_songs_are_found_by_title_and_artist_the_best_known_first(): void
    {
        $this->listOf("Perfect\tEd Sheeran", "Crazy in Love\tBeyoncé feat. Jay-Z", "Imperfect Example\tAn Example Band", "Perfect\tAn Example Band", "Don’t Stop\tAn Example Band");

        $this->getJson('/api/songs/search?query=perf')->assertOk()
            ->assertJsonPath('data.songs', [['title' => 'Perfect', 'artist' => 'Ed Sheeran'], ['title' => 'Perfect', 'artist' => 'An Example Band']]);
        $this->assertSame(['Crazy in Love'], $this->titles('beyonce CRAZY'));
        $this->assertSame(['Don’t Stop'], $this->titles("don't st"));
        $this->assertSame([], $this->titles('100%'));
        $this->assertSame([], $this->titles('??'));
        $this->getJson('/api/songs/search?query=p')->assertUnprocessable();
    }

    public function test_at_most_eight_are_offered(): void
    {
        $this->listOf(...array_map(fn ($n) => "Song {$n}\tAn Example Band", range(1, 12)));

        $this->assertCount(8, $this->titles('song'));
    }

    public function test_the_list_that_ships_loads_and_loads_again(): void
    {
        $count = Song::loadList();

        $this->assertGreaterThan(50000, $count);
        $this->assertSame($count, Song::loadList());
        $this->assertSame($count, Song::count());
        $this->assertContains('Sura Yako', $this->titles('sauti sol sura'));
        $this->assertSame(0, Song::where('title', '')->orWhere('artist', '')->count());
    }

    public function test_a_song_can_be_asked_for_without_its_artist(): void
    {
        $this->postJson('/api/song-requests', ['guest_name' => 'An Example Guest', 'song_data' => ['name' => 'Our Own Song', 'artist' => '']])->assertCreated();

        $this->assertDatabaseHas('song_requests', ['song_title' => 'Our Own Song', 'artist' => '']);
    }

    public function test_an_rsvp_can_ask_for_any_song(): void
    {
        Mail::fake();
        Setting::updateOrCreate(['key' => 'admin_email_notifications'], ['value' => 'true']);
        Setting::updateOrCreate(['key' => 'admin_email'], ['value' => 'couple@example.com']);
        Guest::factory()->create(['unique_code' => 'SONGTYPED', 'name' => 'An Example Guest']);

        $this->postJson('/api/guests/code/SONGTYPED/rsvp', ['attending' => true, 'song_request' => 'Our Own Song', 'song_artist' => 'An Example Band'])->assertOk();

        $request = SongRequest::sole();
        $this->assertSame(['Our Own Song', 'An Example Band', 'An Example Guest'], [$request->song_title, $request->artist, $request->guest_name]);
        Mail::assertSent(AdminRSVPNotification::class, fn ($mail) => $mail->songRequest === 'Our Own Song — An Example Band');
    }

    public function test_an_rsvp_song_without_an_artist_does_not_lose_the_rsvp(): void
    {
        Mail::fake();
        $guest = Guest::factory()->create(['unique_code' => 'SONGONLY']);

        $this->postJson('/api/guests/code/SONGONLY/rsvp', ['attending' => true, 'song_request' => 'Our Own Song'])->assertOk();

        $this->assertSame('confirmed', $guest->fresh()->rsvp_status);
        $this->assertDatabaseHas('song_requests', ['song_title' => 'Our Own Song', 'artist' => '']);
    }
}
