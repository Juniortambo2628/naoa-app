<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Models\EventGuest;
use App\Models\Guest;
use App\Support\GuestLimit;
use App\Tenancy\CurrentWedding;
use App\Traits\ApiResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Each event's own guest list (admin): who is invited, in what role, and —
 * for every event but the main one — their answer, channel, seat and
 * check-in. The main event's answers stay on the guest (see Event).
 */
class EventGuestController extends Controller
{
    use ApiResponse;

    public function index(Request $request, Event $event)
    {
        $request->validate(['status' => 'nullable|in:pending,confirmed,declined', 'search' => 'nullable|string|max:100']);

        $query = Guest::invitedTo($event)->with(['eventGuests' => fn ($q) => $q->where('event_id', $event->id)]);
        if ($request->filled('status')) {
            $query->withStatusFor($event, $request->status);
        }
        if ($request->filled('search')) {
            $query->where(fn ($q) => $q->where('name', 'like', "%{$request->search}%")->orWhere('email', 'like', "%{$request->search}%"));
        }

        $guests = $query->orderBy('name')->get()->map(fn (Guest $guest) => [
            'id' => $guest->id,
            'name' => $guest->name,
            'email' => $guest->email,
            'phone' => $guest->phone,
            'group' => $guest->group,
            'unique_code' => $guest->unique_code,
            'parent_guest_id' => $guest->parent_guest_id,
            'invitation' => $guest->invitationFor($event)?->only(['status', 'sent_at', 'opened_at']),
        ] + $guest->attendanceFor($event, $guest->eventGuests->first()));

        return $this->successResponse([
            'event' => $event,
            'guests' => $guests,
            'counts' => $event->counts(),
            'guest_limit' => GuestLimit::limit(),
        ]);
    }

    /**
     * Invite guests to the event, with their plus-ones (who come along to
     * every event their guest is invited to).
     */
    public function store(Request $request, Event $event)
    {
        $data = $request->validate([
            'guest_ids' => 'required|array|min:1',
            'guest_ids.*' => ['integer', CurrentWedding::exists('guests')],
            'role' => 'nullable|string|max:80',
            'invited_via' => ['nullable', Rule::in(EventGuest::CHANNELS)],
        ]);

        $added = $event->invite(Guest::whereIn('id', $data['guest_ids'])->get(), $data['role'] ?? null, $data['invited_via'] ?? null);

        return $this->successResponse(['added' => $added, 'counts' => $event->counts()], "{$added} added to {$event->name}");
    }

    /** Take guests (and their plus-ones) off the event's list. */
    public function destroy(Request $request, Event $event)
    {
        $data = $request->validate([
            'guest_ids' => 'required|array|min:1',
            'guest_ids.*' => ['integer', CurrentWedding::exists('guests')],
        ]);

        $ids = Guest::whereIn('id', $data['guest_ids'])->orWhereIn('parent_guest_id', $data['guest_ids'])->pluck('id');
        $removed = EventGuest::where('event_id', $event->id)->whereIn('guest_id', $ids)->delete();
        $event->is_main
            ? \App\Models\Invitation::whereIn('guest_id', $ids)->whereNull('event_id')->where('status', 'pending')->delete()
            : \App\Models\Invitation::whereIn('guest_id', $ids)->where('event_id', $event->id)->delete();

        return $this->successResponse(['removed' => $removed, 'counts' => $event->counts()], "{$removed} removed from {$event->name}");
    }

    public function update(Request $request, Event $event, Guest $guest)
    {
        $data = $request->validate([
            'role' => 'nullable|string|max:80',
            'rsvp_status' => 'sometimes|in:pending,confirmed,declined',
            'rsvp_message' => 'nullable|string|max:1000',
            'plus_ones_allowed' => 'sometimes|integer|min:0|max:10',
            'invited_via' => ['nullable', Rule::in(EventGuest::CHANNELS)],
            'table_id' => ['nullable', 'integer', CurrentWedding::exists('tables')],
        ]);

        if (! $guest->isInvitedTo($event)) {
            return $this->errorResponse("{$guest->name} isn't on the guest list for {$event->name}", 422);
        }
        if (! empty($data['table_id']) && \App\Models\Table::whereKey($data['table_id'])->value('event_id') !== ($event->is_main ? null : $event->id)) {
            return $this->errorResponse('That table belongs to another event', 422);
        }

        $guest->updateAttendanceFor($event, $data);

        return $this->successResponse($guest->fresh()->attendanceFor($event));
    }

    public function showDesign(Event $event, string $type)
    {
        abort_unless(in_array($type, Event::DESIGN_TYPES, true), 404);

        return $this->successResponse(['event_id' => $event->id, 'type' => $type, 'design' => $event->design($type)]);
    }

    public function updateDesign(Request $request, Event $event, string $type)
    {
        abort_unless(in_array($type, Event::DESIGN_TYPES, true), 404);
        $data = $request->validate([
            'design' => 'required|string|max:5000000',
            'template_key' => 'nullable|string|max:80',
        ]);

        $event->saveDesign($type, $data['design'], $data['template_key'] ?? null);

        return $this->successResponse(['event_id' => $event->id, 'type' => $type, 'design' => $event->design($type)]);
    }
}
