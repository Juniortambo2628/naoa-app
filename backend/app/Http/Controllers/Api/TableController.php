<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Models\Guest;
use App\Models\Table;
use App\Tenancy\CurrentWedding;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TableController extends Controller
{
    use ApiResponse;

    /**
     * The seating plan of one event (the main event when no `event_id`).
     * Every table comes with its `guests`, wherever the event seats them.
     */
    public function index(Request $request)
    {
        return $this->successResponse($this->tablesFor(InvitationController::eventFrom($request)));
    }

    private function tablesFor(Event $event)
    {
        if ($event->is_main) {
            return Table::whereNull('event_id')->with('guests')->get();
        }

        return Table::where('event_id', $event->id)->with('seatedGuests')->get()
            ->each(function (Table $table) {
                $table->setRelation('guests', $table->seatedGuests);
                $table->unsetRelation('seatedGuests');
            });
    }

    private function withGuests(Table $table): Table
    {
        if (! $table->event_id) {
            return $table->load('guests');
        }
        $table->setRelation('guests', $table->seatedGuests()->get());

        return $table;
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => 'required|string',
            'capacity' => 'required|integer|min:1',
            'type' => 'required|in:round,rectangular',
            'x' => 'integer',
            'y' => 'integer',
            'width' => 'integer',
            'height' => 'integer',
        ]);
        $event = InvitationController::eventFrom($request);

        $table = Table::create($data + ['event_id' => $event->is_main ? null : $event->id]);

        return $this->createdResponse($this->withGuests($table));
    }

    public function update(Request $request, Table $table): JsonResponse
    {
        $data = $request->validate([
            'name' => 'sometimes|string',
            'capacity' => 'sometimes|integer|min:1',
            'type' => 'sometimes|in:round,rectangular',
            'x' => 'sometimes|integer',
            'y' => 'sometimes|integer',
            'width' => 'sometimes|integer',
            'height' => 'sometimes|integer',
        ]);

        $table->update($data);

        return $this->successResponse($this->withGuests($table));
    }

    public function destroy(Table $table): JsonResponse
    {
        $table->delete();

        return $this->deletedResponse('Table deleted');
    }

    public function assignGuest(Request $request, Table $table): JsonResponse
    {
        $request->validate([
            'guest_id' => ['required', CurrentWedding::exists('guests')],
        ]);

        $guest = Guest::findOrFail($request->guest_id);
        if (! $table->event_id) {
            $guest->update(['table_id' => $table->id]);

            return $this->successResponse($this->withGuests($table));
        }

        $event = Event::findOrFail($table->event_id);
        if (! $guest->isInvitedTo($event)) {
            return $this->errorResponse("{$guest->name} isn't on the guest list for {$event->name}", 422);
        }
        $guest->updateAttendanceFor($event, ['table_id' => $table->id]);

        return $this->successResponse($this->withGuests($table));
    }

    /** Take a guest off their table at the main event, or at the event named by `event_id`. */
    public function unassignGuest(Request $request, Guest $guest): JsonResponse
    {
        $event = InvitationController::eventFrom($request);
        if ($event->is_main) {
            $guest->update(['table_id' => null]);
        } elseif ($guest->isInvitedTo($event)) {
            $guest->updateAttendanceFor($event, ['table_id' => null]);
        }

        return $this->successResponse(null, 'Guest unassigned');
    }

    public function publicIndex()
    {
        return $this->successResponse(
            Table::whereNull('event_id')->with(['guests' => fn ($q) => $q->select('id', 'name', 'table_id')])->get()
        );
    }
}
