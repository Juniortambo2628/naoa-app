<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Models\Guest;
use App\Models\LiveUpdate;
use App\Models\ScheduleItem;
use App\Notifications\ScheduleChangedNotification;
use App\Tenancy\CurrentWedding;
use App\Traits\ApiResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Notification;

class ScheduleController extends Controller
{
    use ApiResponse;

    /**
     * Get the wedding schedule (admin): every event, with how many are invited.
     */
    public function index()
    {
        $events = Event::with(['scheduleItems.liveUpdates'])
            ->withCount('eventGuests as invited_count')
            ->orderBy('event_date')
            ->orderBy('sequence')
            ->get();

        return $this->successResponse($events);
    }

    /**
     * The events a guest-site visitor may see: the public ones, and with a
     * guest's code also the events that guest is invited to.
     */
    private function visibleEventIds(Request $request)
    {
        $guestId = $request->filled('code')
            ? Guest::where('unique_code', strtoupper((string) $request->query('code')))->value('id')
            : null;

        return Event::where(fn ($q) => $q->where('is_main', true)->orWhere('visibility', Event::VISIBILITY_PUBLIC)
            ->when($guestId, fn ($q) => $q->orWhereHas('eventGuests', fn ($g) => $g->where('guest_id', $guestId))))
            ->pluck('id');
    }

    /**
     * The guest site's programme: visible events with their items.
     */
    public function publicIndex(Request $request)
    {
        // Guests see programme slots only; set-up and behind-the-scenes slots are the team's.
        $events = Event::with(['scheduleItems' => fn ($q) => $q->programme(), 'scheduleItems.liveUpdates'])
            ->whereIn('id', $this->visibleEventIds($request))
            ->orderBy('event_date')
            ->orderBy('sequence')
            ->get()
            ->makeHidden(['tradition_slug', 'stage_key']);

        return $this->successResponse($events);
    }

    /**
     * Get schedule items of the visible events
     */
    public function getSchedule(Request $request)
    {
        $items = ScheduleItem::with('liveUpdates')
            ->programme()
            ->whereIn('event_id', $this->visibleEventIds($request))
            ->orderBy('order')
            ->get();

        return $this->successResponse($items);
    }

    /**
     * Get the live updates of the visible events (and general ones)
     */
    public function getLiveUpdates(Request $request)
    {
        $visible = $this->visibleEventIds($request);
        $updates = LiveUpdate::with('scheduleItem')
            ->where(fn ($q) => $q->whereNull('schedule_item_id')
                ->orWhereHas('scheduleItem', fn ($i) => $i->programme()->whereIn('event_id', $visible)))
            ->latest()
            ->take(20)
            ->get();

        return $this->successResponse($updates);
    }

    /**
     * Update a schedule item status (admin)
     */
    public function updateItem(Request $request, ScheduleItem $scheduleItem)
    {
        $request->validate([
            'title' => 'sometimes|string|max:255',
            'start_time' => 'sometimes|date_format:H:i',
            'end_time' => 'nullable|date_format:H:i',
            'description' => 'nullable|string',
            'location' => 'nullable|string|max:255',
            'status' => 'sometimes|in:upcoming,current,completed',
        ]);

        $scheduleItem->update($request->only([
            'title', 'start_time', 'end_time', 'description', 'location', 'status',
        ]));

        // If setting to current, set all others to upcoming or completed
        if ($request->status === 'current') {
            ScheduleItem::where('id', '!=', $scheduleItem->id)
                ->where('event_id', $scheduleItem->event_id)
                ->where('order', '<', $scheduleItem->order)
                ->update(['status' => 'completed']);

            ScheduleItem::where('id', '!=', $scheduleItem->id)
                ->where('event_id', $scheduleItem->event_id)
                ->where('order', '>', $scheduleItem->order)
                ->update(['status' => 'upcoming']);
        }

        // Notify confirmed guests of schedule changes
        if ($request->has('notify_guests') && $request->notify_guests) {
            // Only the guests coming to this item's event.
            $event = Event::find($scheduleItem->event_id) ?? Event::main();
            $confirmedGuests = Guest::invitedTo($event)
                ->withStatusFor($event, 'confirmed')
                ->whereNotNull('email')
                ->get();

            Notification::send($confirmedGuests, new ScheduleChangedNotification(
                'updated',
                $scheduleItem->title,
                [
                    'time' => $scheduleItem->start_time,
                    'location' => $scheduleItem->location,
                    'description' => $scheduleItem->description,
                ]
            ));
        }

        return $this->successResponse($scheduleItem->fresh());
    }

    /**
     * Post a live update (admin)
     */
    public function postUpdate(Request $request)
    {
        $request->validate([
            'schedule_item_id' => ['nullable', CurrentWedding::exists('schedule_items')],
            'message' => 'required|string|max:500',
            'type' => 'in:normal,important,alert',
        ]);

        $update = LiveUpdate::create([
            'schedule_item_id' => $request->schedule_item_id,
            'message' => $request->message,
            'type' => $request->type ?? 'normal',
        ]);

        event(new \App\Events\LiveUpdatePosted($update));

        return $this->createdResponse($update);
    }

    /**
     * Create event (admin)
     */
    public function storeEvent(Request $request)
    {
        $data = $request->validate([
            'name' => 'required|string|max:255',
            'event_date' => 'required|date',
            ...self::eventRules(),
        ]);

        // A new event that isn't the wedding day is for the guests invited to it.
        $event = Event::create($data + ['visibility' => Event::VISIBILITY_INVITED]);

        return $this->createdResponse($event);
    }

    /**
     * Update an event (admin)
     */
    public function updateEvent(Request $request, Event $event)
    {
        $data = $request->validate([
            'name' => 'sometimes|string|max:255',
            'event_date' => 'sometimes|date',
            ...self::eventRules(),
        ]);

        $event->update($data);

        return $this->successResponse($event);
    }

    /** Fields an event's create and update share. */
    private static function eventRules(): array
    {
        return [
            'event_time' => 'nullable|date_format:H:i',
            'venue' => 'nullable|string|max:255',
            'description' => 'nullable|string',
            'hosted_at' => ['nullable', \Illuminate\Validation\Rule::in(Event::HOSTED_AT)],
            'visibility' => ['sometimes', \Illuminate\Validation\Rule::in([Event::VISIBILITY_PUBLIC, Event::VISIBILITY_INVITED])],
            'dress_code' => 'nullable|string|max:1000',
            'bring' => 'nullable|array|max:20',
            'bring.*' => 'string|max:200',
            'sequence' => 'sometimes|integer|min:0|max:1000',
        ];
    }

    /**
     * Delete an event (admin). The wedding day itself stays.
     */
    public function destroyEvent(Event $event)
    {
        if ($event->is_main) {
            return $this->errorResponse('The wedding day can’t be deleted — every guest is invited to it. Rename it or change its details instead.', 422);
        }
        $event->scheduleItems()->delete();
        $event->delete();

        return $this->deletedResponse('Event deleted successfully');
    }

    /**
     * Add schedule item to event (admin)
     */
    public function storeScheduleItem(Request $request, Event $event)
    {
        $request->validate([
            'title' => 'required|string|max:255',
            'start_time' => 'required|date_format:H:i',
            'end_time' => 'nullable|date_format:H:i',
            'description' => 'nullable|string',
            'location' => 'nullable|string|max:255',
            'type' => 'nullable|string|max:50',
        ]);

        $order = $event->scheduleItems()->max('order') + 1;

        $item = $event->scheduleItems()->create([
            ...$request->only(['title', 'start_time', 'end_time', 'description', 'location', 'type']),
            'order' => $order,
        ]);

        return $this->createdResponse($item);
    }

    /**
     * Delete a schedule item (admin)
     */
    public function destroyItem(ScheduleItem $scheduleItem)
    {
        $scheduleItem->delete();

        return $this->deletedResponse('Item deleted successfully');
    }
}
