<?php

namespace Tests\Feature;

use App\Models\PageContent;
use App\Models\PlayedSong;
use App\Models\PlaylistSong;
use App\Models\SongRequest;
use App\Models\User;
use App\Models\Wedding;
use App\Services\WeddingEraser;
use App\Tenancy\CurrentWedding;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** "What was that song?": the team notes what plays, guests look it up. */
class PlayedSongTest extends TestCase
{
    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        $this->owner = User::factory()->create();
        $this->travelTo('2027-01-02 18:40:00'); // 9:40 pm in Kenya
    }

    private function play(array $what): TestResponse
    {
        return $this->actingAs($this->owner, 'sanctum')->postJson('/api/played-songs-admin', $what);
    }

    private function log(): array
    {
        return PlayedSong::latestFirst()->get()->map(fn ($s) => $s->played_at->format('d H:i').' '.$s->title)->all();
    }

    public function test_a_song_is_noted_as_it_plays_the_latest_first(): void
    {
        $this->play(['title' => 'Perfect', 'artist' => 'Ed Sheeran'])->assertOk()->assertJsonPath('data.already', false);
        $this->travel(6)->minutes();
        $this->play(['title' => 'Malaika'])->assertOk();

        $this->assertSame(['02 18:46 Malaika', '02 18:40 Perfect'], $this->log());
        $this->getJson('/api/played-songs-admin')->assertOk()->assertJsonPath('data.songs.0.title', 'Malaika')->assertJsonPath('data.songs.0.artist', '');
    }

    public function test_a_missed_song_can_be_added_with_its_kenyan_time(): void
    {
        $this->play(['title' => 'Earlier', 'time' => '20:15'])->assertOk();
        $this->assertSame(['02 17:15 Earlier'], $this->log());

        // Just after midnight, ten to twelve was last night.
        $this->travelTo('2027-01-02 21:10:00');
        $this->play(['title' => 'Before Midnight', 'time' => '23:50'])->assertOk();
        $this->assertSame('02 20:50 Before Midnight', $this->log()[0]);

        $this->play(['title' => 'Nonsense', 'time' => '25:99'])->assertUnprocessable();
    }

    public function test_pressing_twice_is_one_play_but_a_song_can_play_again_later(): void
    {
        $this->play(['title' => 'Perfect', 'artist' => 'Ed Sheeran']);
        $this->play(['title' => 'perfect', 'artist' => 'ed sheeran'])->assertOk()->assertJsonPath('data.already', true);
        $this->assertCount(1, $this->log());

        $this->travel(2)->hours();
        $this->play(['title' => 'Perfect', 'artist' => 'Ed Sheeran'])->assertJsonPath('data.already', false);
        $this->assertCount(2, $this->log());
    }

    public function test_requests_the_playlist_and_the_log_agree(): void
    {
        $asked = SongRequest::factory()->create(['song_title' => 'Sura Yako', 'artist' => 'Sauti Sol', 'is_played' => false]);
        $song = PlaylistSong::create(['title' => 'Sura Yako', 'artist' => 'Sauti Sol', 'song_request_id' => $asked->id]);

        $this->play(['playlist_song_id' => $song->id])->assertOk();
        $this->assertTrue($asked->fresh()->is_played);
        $this->getJson('/api/played-songs-admin')->assertJsonPath('data.songs.0.playlist_song_id', $song->id);

        $this->deleteJson('/api/played-songs-admin/'.PlayedSong::sole()->id)->assertOk();
        $this->assertFalse($asked->fresh()->is_played);
        $this->assertSame([], $this->log());

        // Marked on the requests page, and marked back. Marking it again changes nothing.
        $this->patchJson("/api/song-requests-admin/{$asked->id}/played", ['played' => true])->assertOk();
        $this->travel(1)->hours();
        $this->patchJson("/api/song-requests-admin/{$asked->id}/played", ['played' => true])->assertOk();
        $this->assertSame(['02 18:40 Sura Yako'], $this->log());
        $this->patchJson("/api/song-requests-admin/{$asked->id}/played", ['played' => false])->assertOk();
        $this->assertSame([], $this->log());
    }

    public function test_guests_see_it_only_once_it_is_switched_on(): void
    {
        $this->play(['title' => 'Perfect', 'artist' => 'Ed Sheeran']);
        $this->getJson('/api/played-songs')->assertOk()->assertJsonPath('data.songs', []);

        PageContent::create(['section_key' => PlayedSong::SECTION, 'content' => [], 'is_visible' => true]);
        $song = $this->getJson('/api/played-songs')->assertOk()->json('data.songs.0');
        $this->assertSame(['id', 'title', 'artist', 'played_at'], array_keys($song));
        $this->assertStringStartsWith('2027-01-02T18:40:00', $song['played_at']);
    }

    public function test_guests_and_viewers_cannot_change_it_and_weddings_are_apart(): void
    {
        $this->getJson('/api/played-songs-admin')->assertUnauthorized();
        $this->postJson('/api/played-songs-admin', ['title' => 'Perfect'])->assertUnauthorized();

        $theirs = CurrentWedding::run(Wedding::factory()->create(), fn () => [PlayedSong::note(['title' => 'Theirs', 'artist' => '']), PlaylistSong::create(['title' => 'Theirs'])]);
        $this->play(['playlist_song_id' => $theirs[1]->id])->assertUnprocessable();
        $this->deleteJson('/api/played-songs-admin/'.$theirs[0]->id)->assertNotFound();
        $this->getJson('/api/played-songs-admin')->assertJsonPath('data.songs', []);
        $this->play([])->assertUnprocessable();

        $this->actingAs(User::factory()->create(['role' => User::ROLE_VIEWER]), 'sanctum');
        $this->getJson('/api/played-songs-admin')->assertOk();
        $this->postJson('/api/played-songs-admin', ['title' => 'Perfect'])->assertForbidden();
    }

    public function test_deleting_a_wedding_deletes_its_log(): void
    {
        $this->play(['title' => 'Perfect']);
        app(WeddingEraser::class)->erase($this->wedding);
        $this->assertDatabaseCount('played_songs', 0);
    }
}
