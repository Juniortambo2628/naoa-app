<?php

namespace App\Models;

use App\Models\Concerns\RecordsRevisions;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * A song that played at the wedding, and when: marked by the couple, their
 * team or the DJ. Guests look it up from their invitation ("What was that
 * song?") once its page section (self::SECTION) is switched on.
 */
class PlayedSong extends Model
{
    use Concerns\BelongsToWedding;
    use RecordsRevisions;

    /** Its key in page_contents: missing or off, guests don't see it. */
    public const SECTION = 'played_songs';

    /** The most that are listed, the latest first. */
    public const MOST = 500;

    /** Pressed twice, or by two people: the same song within this is one play. */
    private const SAME_PLAY_MINUTES = 5;

    protected string $revisionModule = 'songs';

    protected $fillable = ['playlist_song_id', 'song_request_id', 'title', 'artist', 'played_at'];

    protected $casts = ['played_at' => 'datetime'];

    public function scopeLatestFirst(Builder $songs): void
    {
        $songs->orderByDesc('played_at')->orderByDesc('id')->limit(self::MOST);
    }

    /**
     * Note a song as played. A play that's already noted is given back instead.
     *
     * @param  array{title: string, artist: string, playlist_song_id?: int, song_request_id?: ?int}  $song
     */
    public static function note(array $song, ?Carbon $at = null): self
    {
        $at ??= now();
        $near = [$at->copy()->subMinutes(self::SAME_PLAY_MINUTES), $at->copy()->addMinutes(self::SAME_PLAY_MINUTES)];
        $same = self::whereBetween('played_at', $near)->get()
            ->first(fn (self $played) => PlaylistSong::sameAs($played->title, $played->artist) === PlaylistSong::sameAs($song['title'], $song['artist']));

        return $same ?? self::create($song + ['played_at' => $at]);
    }
}
