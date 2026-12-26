<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Conflict;
use App\Models\Event;
use App\Models\ScheduleItem;
use App\Models\Vendor;
use App\Models\WeddingRole;
use App\Services\Documents\ConflictDetector;
use App\Tenancy\CurrentWedding;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * The run-sheet: each event's slots in time order, with who owns each one
 * (someone on the wedding team) and which vendor is involved. Programme
 * slots are also the guests' programme on the website; set-up, breakdown
 * and behind-the-scenes slots are for the team. Every change re-runs the
 * clash checks.
 */
class RunSheetController extends Controller
{
    use ApiResponse;

    public function __construct(private ConflictDetector $conflicts) {}

    public function index(): JsonResponse
    {
        $events = Event::with(['scheduleItems.owner.guest:id,name,phone', 'scheduleItems.vendor:id,name,phone'])
            ->orderBy('event_date')->orderBy('sequence')->get();
        $conflicts = Conflict::where('status', 'open')->whereNotNull('event_id')->get()->groupBy('event_id');

        return $this->successResponse([
            'events' => $events->map(fn (Event $e) => [
                'id' => $e->id, 'name' => $e->name, 'event_date' => $e->event_date?->toDateString(),
                'event_time' => $e->event_time?->format('H:i'), 'venue' => $e->venue, 'is_main' => $e->is_main,
                'slots' => $e->scheduleItems->sortBy(fn ($i) => $this->sortKey($i))->values()->map(fn ($i) => $this->present($i)),
                'conflicts' => ($conflicts[$e->id] ?? collect())->values(),
            ]),
            'owners' => WeddingRole::with('guest:id,name')->get()
                ->map(fn (WeddingRole $r) => ['id' => $r->id, 'name' => $r->guest?->name, 'label' => $r->label])->sortBy('name')->values(),
            'vendors' => Vendor::orderBy('name')->get(['id', 'name']),
            'kinds' => ScheduleItem::KINDS,
        ]);
    }

    public function store(Request $request, Event $event): JsonResponse
    {
        $item = $event->scheduleItems()->create($this->validated($request, true) + ['order' => (int) $event->scheduleItems()->max('order') + 1]);
        $this->conflicts->run();

        return $this->createdResponse($this->present($item->load(['owner.guest', 'vendor'])), 'Added to the run-sheet');
    }

    public function update(Request $request, ScheduleItem $item): JsonResponse
    {
        $item->update($this->validated($request, false));
        $this->conflicts->run();

        return $this->successResponse($this->present($item->fresh(['owner.guest', 'vendor'])), 'Saved');
    }

    public function destroy(ScheduleItem $item): JsonResponse
    {
        $item->delete();
        $this->conflicts->run();

        return $this->deletedResponse('Removed from the run-sheet');
    }

    public function dismiss(Conflict $conflict): JsonResponse
    {
        $conflict->update(['status' => 'dismissed']);

        return $this->successResponse(null, 'Dismissed');
    }

    private function validated(Request $request, bool $creating): array
    {
        $wedding = CurrentWedding::id();

        return $request->validate([
            'title' => [$creating ? 'required' : 'sometimes', 'string', 'max:255'],
            'start_time' => [$creating ? 'required' : 'sometimes', 'date_format:H:i'],
            'end_time' => 'nullable|date_format:H:i',
            'description' => 'nullable|string|max:2000',
            'location' => 'nullable|string|max:255',
            'kind' => ['sometimes', Rule::in(ScheduleItem::KINDS)],
            'wedding_role_id' => ['nullable', 'integer', Rule::exists('wedding_roles', 'id')->where('wedding_id', $wedding)],
            'vendor_id' => ['nullable', 'integer', Rule::exists('vendors', 'id')->where('wedding_id', $wedding)],
        ]);
    }

    /** Time order where the small hours (before 6am) come after the evening. */
    private function sortKey(ScheduleItem $item): string
    {
        $time = $item->hhmm('start_time') ?? '00:00';

        return ((int) substr($time, 0, 2) < 6 ? '1' : '0').$time.sprintf('%06d', $item->order);
    }

    private function present(ScheduleItem $i): array
    {
        return [
            'id' => $i->id, 'title' => $i->title, 'start_time' => $i->hhmm('start_time'), 'end_time' => $i->hhmm('end_time'),
            'description' => $i->description, 'location' => $i->location, 'kind' => $i->kind ?? 'programme',
            'owner' => $i->owner ? ['id' => $i->owner->id, 'name' => $i->owner->guest?->name, 'label' => $i->owner->label] : null,
            'vendor' => $i->vendor ? ['id' => $i->vendor->id, 'name' => $i->vendor->name] : null,
        ];
    }
}
