<?php

namespace Tests\Feature;

use App\Models\PageContent;
use App\Models\PlaylistSong;
use App\Models\Revision;
use App\Models\SongRequest;
use App\Models\User;
use App\Models\Wedding;
use App\Services\WeddingEraser;
use App\Tenancy\CurrentWedding;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** The couple's playlist, and what guests see of it. */
class PlaylistTest extends TestCase
{
    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        $this->owner = User::factory()->create();
    }

    private function add(array $what): TestResponse
    {
        return $this->actingAs($this->owner, 'sanctum')->postJson('/api/playlist-admin', $what);
    }

    private function request(string $title, string $artist, string $guest = 'An Example Guest'): SongRequest
    {
        return SongRequest::factory()->create(['song_title' => $title, 'artist' => $artist, 'guest_name' => $guest]);
    }

    private function titles(): array
    {
        return PlaylistSong::inOrder()->pluck('title')->all();
    }

    public function test_a_couple_adds_their_own_songs_and_guests_requests(): void
    {
        $asked = $this->request('Sura Yako', 'Sauti Sol');

        $this->add(['title' => 'Perfect', 'artist' => 'Ed Sheeran'])->assertOk()->assertJsonPath('data.added', 1);
        $this->add(['title' => 'A Song With No Artist'])->assertOk()->assertJsonPath('data.added', 1);
        $this->add(['requests' => [$asked->id]])->assertOk()->assertJsonPath('data.added', 1);

        $songs = $this->getJson('/api/playlist-admin')->assertOk()->json('data.songs');
        $this->assertSame(['Perfect', 'A Song With No Artist', 'Sura Yako'], array_column($songs, 'title'));
        $this->assertSame([null, null, 'An Example Guest'], array_column($songs, 'asked_by'));
        $this->assertSame('', $songs[1]['artist']);
    }

    public function test_a_song_that_is_already_there_is_not_added_twice(): void
    {
        $this->add(['title' => 'Crazy in Love', 'artist' => 'Beyoncé']);
        $this->add(['title' => 'crazy in love ', 'artist' => 'BEYONCE'])->assertOk()->assertJsonPath('data.added', 0)->assertJsonPath('data.already', 1);

        $twice = [$this->request('Perfect', 'Ed Sheeran')->id, $this->request('Perfect', 'Ed Sheeran')->id];
        $this->add(['requests' => $twice])->assertJsonPath('data.added', 1)->assertJsonPath('data.already', 1);

        // Another singer's is another song, and so are two names without a plain letter in them.
        $this->add(['title' => 'Perfect', 'artist' => 'An Example Band'])->assertJsonPath('data.added', 1);
        $this->assertNotSame(PlaylistSong::sameAs('★', ''), PlaylistSong::sameAs('♥', ''));
        $this->assertCount(3, $this->titles());
    }

    public function test_songs_can_be_put_in_order(): void
    {
        foreach (['One', 'Two', 'Three'] as $title) {
            $this->add(['title' => $title]);
        }
        [$one, $two, $three] = PlaylistSong::inOrder()->pluck('id')->all();

        // "Three" was added after this page loaded: it stays, at the end.
        $this->putJson('/api/playlist-admin/reorder', ['ids' => [$two, $one]])->assertOk();
        $this->assertSame(['Two', 'One', 'Three'], $this->titles());

        $this->putJson('/api/playlist-admin/reorder', ['ids' => [$three, $two, $one]])->assertOk();
        $this->assertSame(['Three', 'Two', 'One'], $this->titles());
        $this->add(['title' => 'Four']);
        $this->assertSame('Four', $this->titles()[3]);
    }

    public function test_guests_see_the_playlist_only_once_it_is_switched_on_and_never_who_asked(): void
    {
        $this->add(['requests' => [$this->request('Perfect', 'Ed Sheeran', 'Amina Example')->id]]);

        // Off for every wedding until the couple switches it on.
        $this->getJson('/api/playlist')->assertOk()->assertJsonPath('data.songs', []);
        $section = PageContent::create(['section_key' => PlaylistSong::SECTION, 'content' => [], 'is_visible' => false]);
        $this->getJson('/api/playlist')->assertOk()->assertJsonPath('data.songs', []);

        $section->update(['is_visible' => true]);
        $shown = $this->getJson('/api/playlist')->assertOk()->assertJsonPath('data.songs.0.title', 'Perfect');
        $this->assertSame(['id', 'title', 'artist'], array_keys($shown->json('data.songs.0')));
        $shown->assertDontSee('Amina');
    }

    public function test_viewers_see_it_but_cannot_change_it_and_guests_cannot_manage_it(): void
    {
        $this->getJson('/api/playlist-admin')->assertUnauthorized();
        $this->postJson('/api/playlist-admin', ['title' => 'Perfect'])->assertUnauthorized();

        $this->add(['title' => 'Perfect']);
        $viewer = User::factory()->create(['role' => User::ROLE_VIEWER]);
        $this->actingAs($viewer, 'sanctum')->getJson('/api/playlist-admin')->assertOk()->assertJsonCount(1, 'data.songs');
        $this->postJson('/api/playlist-admin', ['title' => 'Halo'])->assertForbidden();
        $this->deleteJson('/api/playlist-admin/'.PlaylistSong::sole()->id)->assertForbidden();
    }

    public function test_one_wedding_never_touches_anothers(): void
    {
        [$request, $song] = CurrentWedding::run(Wedding::factory()->create(), fn () => [
            $this->request('Theirs', 'An Example Band'), PlaylistSong::create(['title' => 'Theirs']),
        ]);

        $this->add(['requests' => [$request->id]])->assertUnprocessable();
        $this->putJson('/api/playlist-admin/reorder', ['ids' => [$song->id]])->assertUnprocessable();
        $this->deleteJson("/api/playlist-admin/{$song->id}")->assertNotFound();
        $this->getJson('/api/playlist-admin')->assertJsonPath('data.songs', []);
    }

    public function test_what_was_sent_is_checked_and_a_playlist_has_a_limit(): void
    {
        $this->add([])->assertUnprocessable();
        $this->add(['title' => str_repeat('a', 201)])->assertUnprocessable();

        PlaylistSong::insert(array_map(fn ($n) => ['wedding_id' => $this->wedding->id, 'title' => "Song {$n}", 'artist' => '', 'order' => $n], range(1, PlaylistSong::MOST - 1)));
        $two = [$this->request('First', 'An Example Band')->id, $this->request('Second', 'An Example Band')->id];
        $this->add(['requests' => $two])->assertOk()->assertJsonPath('data.added', 1)->assertJsonPath('data.full', true);
        $this->add(['title' => 'One Too Many'])->assertUnprocessable()->assertJsonPath('message', 'Your playlist is full: it holds up to 300 songs.');
        $this->add(['title' => 'First', 'artist' => 'An Example Band'])->assertOk()->assertJsonPath('data.already', 1);
    }

    public function test_removing_a_request_or_a_name_keeps_the_song(): void
    {
        $asked = $this->request('Perfect', 'Ed Sheeran', 'Amina Example');
        $this->add(['requests' => [$asked->id]]);
        $this->assertStringNotContainsString('Amina', Revision::where('revisionable_type', PlaylistSong::class)->get()->toJson());

        $this->deleteJson("/api/song-requests-admin/{$asked->id}")->assertOk();
        $this->getJson('/api/playlist-admin')->assertJsonPath('data.songs.0.title', 'Perfect')->assertJsonPath('data.songs.0.asked_by', null);

        $this->deleteJson('/api/playlist-admin/'.PlaylistSong::sole()->id)->assertOk();
        $this->assertSame([], $this->titles());
    }

    public function test_deleting_a_wedding_deletes_its_playlist(): void
    {
        $this->add(['title' => 'Perfect']);
        app(WeddingEraser::class)->erase($this->wedding);
        $this->assertDatabaseCount('playlist_songs', 0);
    }
}
