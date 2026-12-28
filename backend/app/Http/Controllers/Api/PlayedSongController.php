<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PageContent;
use App\Models\PlayedSong;
use App\Models\PlaylistSong;
use App\Models\SongRequest;
use App\Tenancy\CurrentWedding;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/** "What was that song?": what played at the wedding, noted by the team and looked up by guests. */
class PlayedSongController extends Controller
{
    use ApiResponse;

    /** Weddings on Naoa are in Kenya: a time someone types is Kenyan. */
    private const TIMEZONE = 'Africa/Nairobi';

    /** For guests: the songs and their times. Empty until it's switched on. */
    public function index(): JsonResponse
    {
        $shown = PageContent::where('section_key', PlayedSong::SECTION)->where('is_visible', true)->exists();

        return $this->successResponse([
            'songs' => $shown ? PlayedSong::latestFirst()->get(['id', 'title', 'artist', 'played_at']) : [],
        ]);
    }

    /** For the couple and their team. */
    public function manage(): JsonResponse
    {
        return $this->successResponse([
            'songs' => PlayedSong::latestFirst()->get(['id', 'title', 'artist', 'played_at', 'playlist_song_id']),
        ]);
    }

    /** A song that's playing now, or that played at `time` (in the last 24 hours): by name, or from the playlist. */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'title' => 'required_without:playlist_song_id|string|max:200',
            'artist' => 'nullable|string|max:200',
            'playlist_song_id' => ['required_without:title', 'integer', CurrentWedding::exists('playlist_songs')],
            'time' => 'nullable|date_format:H:i',
        ]);

        $song = ['title' => $data['title'] ?? '', 'artist' => (string) ($data['artist'] ?? '')];
        if (isset($data['playlist_song_id'])) {
            $from = PlaylistSong::findOrFail($data['playlist_song_id']);
            $song = ['title' => $from->title, 'artist' => $from->artist, 'playlist_song_id' => $from->id, 'song_request_id' => $from->song_request_id];
        }

        $played = DB::transaction(function () use ($song, $data) {
            $played = PlayedSong::note($song, $this->when($data['time'] ?? null));
            // A guest's request that came by way of the playlist has been played too.
            if ($request = SongRequest::find($played->song_request_id)) {
                $request->is_played || $request->update(['is_played' => true, 'played_at' => $played->played_at]);
            }

            return $played;
        });

        return $this->successResponse([
            'song' => $played->only(['id', 'title', 'artist', 'played_at']),
            'already' => ! $played->wasRecentlyCreated,
        ]);
    }

    /** Taken off the log; the guest's request it came from goes back to not played. */
    public function destroy(PlayedSong $playedSong): JsonResponse
    {
        DB::transaction(function () use ($playedSong) {
            $playedSong->delete();
            $request = $playedSong->song_request_id;
            if ($request && ! PlayedSong::where('song_request_id', $request)->exists()) {
                SongRequest::find($request)?->update(['is_played' => false, 'played_at' => null]);
            }
        });

        return $this->deletedResponse('Song taken off the log');
    }

    /** 23:50 typed at 00:10 was last night. */
    private function when(?string $time): Carbon
    {
        if (! $time) {
            return now();
        }

        $at = now(self::TIMEZONE)->setTimeFromTimeString($time);

        return ($at->isFuture() ? $at->subDay() : $at)->utc();
    }
}
