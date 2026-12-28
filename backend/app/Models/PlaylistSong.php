<?php

namespace App\Models;

use App\Models\Concerns\RecordsRevisions;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A song on the couple's playlist: one they picked, or one a guest asked for.
 * Guests see the playlist on the wedding site once its page section
 * (self::SECTION) is switched on.
 */
class PlaylistSong extends Model
{
    use Concerns\BelongsToWedding;
    use HasFactory, RecordsRevisions;

    /** Its key in page_contents: missing or off, guests don't see the playlist. */
    public const SECTION = 'playlist';

    /** The most songs on one playlist. */
    public const MOST = 300;

    protected string $revisionModule = 'songs';

    protected $fillable = ['song_request_id', 'title', 'artist', 'order'];

    protected $casts = ['order' => 'integer'];

    public function songRequest(): BelongsTo
    {
        return $this->belongsTo(SongRequest::class);
    }

    public function scopeInOrder(Builder $songs): void
    {
        $songs->orderBy('order')->orderBy('id');
    }

    /** The same song, however it was typed. */
    public static function sameAs(string $title, ?string $artist): string
    {
        // A name in a script that has no plain letters is compared as it is.
        $plain = fn (string $text) => Song::words($text) ?: mb_strtolower(trim($text));

        return $plain($title).'|'.$plain((string) $artist);
    }

    public function revisionIgnored(): array
    {
        return ['order'];
    }
}
