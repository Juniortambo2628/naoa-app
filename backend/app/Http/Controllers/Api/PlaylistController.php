<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PageContent;
use App\Models\PlaylistSong;
use App\Models\SongRequest;
use App\Tenancy\CurrentWedding;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** The couple's playlist: they put it together, guests see it once it's switched on. */
class PlaylistController extends Controller
{
    use ApiResponse;

    /** For guests: the songs, and nothing about who asked for them. Empty until it's switched on. */
    public function index(): JsonResponse
    {
        $shown = PageContent::where('section_key', PlaylistSong::SECTION)->where('is_visible', true)->exists();

        return $this->successResponse([
            'songs' => $shown ? PlaylistSong::inOrder()->get(['id', 'title', 'artist']) : [],
        ]);
    }

    /** For the couple and their team: with the request each song came from. */
    public function manage(): JsonResponse
    {
        return $this->successResponse([
            'songs' => PlaylistSong::inOrder()->with('songRequest:id,guest_name')->get()->map(fn (PlaylistSong $song) => [
                'id' => $song->id,
                'title' => $song->title,
                'artist' => $song->artist,
                'song_request_id' => $song->song_request_id,
                'asked_by' => $song->songRequest?->guest_name,
            ]),
        ]);
    }

    /** Add one song by name, or songs guests asked for. A song that's already there is left as it is. */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'title' => 'required_without:requests|string|max:200',
            'artist' => 'nullable|string|max:200',
            'requests' => 'required_without:title|array|min:1|max:'.PlaylistSong::MOST,
            'requests.*' => ['integer', CurrentWedding::exists('song_requests')],
        ]);

        $new = isset($data['requests'])
            ? SongRequest::whereIn('id', $data['requests'])->orderBy('created_at')->orderBy('id')->get()
                ->map(fn (SongRequest $r) => ['title' => $r->song_title, 'artist' => (string) $r->artist, 'song_request_id' => $r->id])
            : collect([['title' => $data['title'], 'artist' => (string) ($data['artist'] ?? '')]]);

        [$added, $full] = DB::transaction(function () use ($new) {
            $there = PlaylistSong::inOrder()->get(['id', 'title', 'artist', 'order']);
            $known = $there->map(fn ($s) => PlaylistSong::sameAs($s->title, $s->artist))->flip();
            $order = $there->max('order') ?? -1;
            $added = 0;

            foreach ($new as $song) {
                $key = PlaylistSong::sameAs($song['title'], $song['artist']);
                if ($known->has($key)) {
                    continue;
                }
                if ($there->count() + $added >= PlaylistSong::MOST) {
                    return [$added, true];
                }
                PlaylistSong::create($song + ['order' => ++$order]);
                $known->put($key, true);
                $added++;
            }

            return [$added, false];
        });

        if ($full && $added === 0) {
            return $this->errorResponse('Your playlist is full: it holds up to '.PlaylistSong::MOST.' songs.', 422);
        }

        return $this->successResponse(['added' => $added, 'already' => $full ? 0 : $new->count() - $added, 'full' => $full]);
    }

    /** The song ids, first to last. */
    public function reorder(Request $request): JsonResponse
    {
        $data = $request->validate([
            'ids' => 'required|array',
            'ids.*' => ['integer', 'distinct', CurrentWedding::exists('playlist_songs')],
        ]);

        DB::transaction(function () use ($data) {
            // Songs added since the page loaded keep their place, after the ones it knew.
            $rest = PlaylistSong::inOrder()->whereNotIn('id', $data['ids'])->pluck('id')->all();
            foreach ([...$data['ids'], ...$rest] as $order => $id) {
                PlaylistSong::whereKey($id)->update(['order' => $order]);
            }
        });

        return $this->successResponse(null, 'Order saved');
    }

    public function destroy(PlaylistSong $playlistSong): JsonResponse
    {
        $playlistSong->delete();

        return $this->deletedResponse('Song removed from the playlist');
    }
}
