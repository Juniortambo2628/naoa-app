<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\BudgetItem;
use App\Models\Event;
use App\Models\Gift;
use App\Models\Guest;
use App\Models\ScheduleItem;
use App\Models\SongRequest;
use App\Models\Task;
use App\Models\WeddingRole;
use App\Traits\ApiResponse;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

/**
 * The dashboard's search, over the current wedding's records (GET
 * /search?q=wanjiku): guests, tasks, budget lines, events and their programme,
 * gifts, the wedding team and songs. A record matches when it holds every word.
 *
 * It gives only what everyone who can open the wedding already sees on those
 * pages, viewers included, and never another wedding's (the models' scope).
 * A guest's email or phone finds them but isn't given, nor are their code,
 * location or dietary notes, nor any amount of money.
 */
class SearchController extends Controller
{
    use ApiResponse;

    /** The most of each kind. */
    private const EACH = 8;

    public function __invoke(Request $request): JsonResponse
    {
        $query = trim((string) ($request->validate(['q' => 'nullable|string|max:100'])['q'] ?? ''));
        if (mb_strlen($query) < 2) {
            return $this->successResponse([]);
        }

        $team = WeddingRole::with('guest:id,name')->whereHas('guest', fn ($guest) => $this->matching($guest, ['name'], $query));

        return $this->successResponse(collect([
            'guest' => $this->find(Guest::query(), ['name', 'group', 'email', 'phone'], $query)
                ->map(fn ($g) => ['id' => $g->id, 'title' => $g->name, 'text' => $g->group]),
            'task' => $this->find(Task::query(), ['title', 'notes'], $query)
                ->map(fn ($t) => ['id' => $t->id, 'title' => $t->title, 'date' => $t->due_date?->toDateString(), 'done' => (bool) $t->completed_at]),
            'budget' => $this->find(BudgetItem::query(), ['name', 'vendor', 'notes'], $query)
                ->map(fn ($b) => ['id' => $b->id, 'title' => $b->name, 'text' => $b->vendor]),
            'event' => $this->find(Event::query(), ['name', 'venue'], $query)
                ->map(fn ($e) => ['id' => $e->id, 'title' => $e->name, 'text' => $e->venue, 'date' => $e->event_date?->toDateString()]),
            'programme' => $this->find(ScheduleItem::programme()->where('status', '!=', 'deleted')->with('event:id,name'), ['title', 'location'], $query)
                ->map(fn ($i) => ['id' => $i->id, 'title' => $i->title, 'text' => $i->event?->name]),
            'gift' => $this->find(Gift::query(), ['name', 'description'], $query)
                ->map(fn ($g) => ['id' => $g->id, 'title' => $g->name]),
            'team' => $team->latest('id')->limit(self::EACH)->get()->toBase()
                ->map(fn ($r) => ['id' => $r->id, 'title' => $r->guest->name, 'text' => $r->label]),
            'song' => $this->find(SongRequest::query(), ['song_title', 'artist', 'guest_name'], $query)
                ->map(fn ($s) => ['id' => $s->id, 'title' => $s->song_title, 'text' => $s->artist]),
        ])->flatMap(fn ($found, $type) => $found->map(fn ($r) => ['type' => $type] + $r))->values());
    }

    /** The newest records with every word of the query somewhere in `$fields`. */
    private function find(Builder $records, array $fields, string $query): Collection
    {
        return $this->matching($records, $fields, $query)->latest('id')->limit(self::EACH)->get()->toBase();
    }

    private function matching(Builder $records, array $fields, string $query): Builder
    {
        foreach (preg_split('/\s+/u', $query, -1, PREG_SPLIT_NO_EMPTY) as $word) {
            $records->whereAny($fields, 'like', "%{$word}%");
        }

        return $records;
    }
}
