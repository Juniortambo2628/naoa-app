<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\GuestStay;
use App\Models\GuestTravelDetail;
use App\Services\Plan\GuestStays;
use App\Services\Plan\PlanSuggestions;
use App\Tenancy\CurrentWedding;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Guest stays (rooms the planner arranges): several per guest, shared rooms,
 * meal plan and who pays; a room list per property to send the venue or
 * hotel; couple-paid rooms kept on the budget.
 */
class GuestStayController extends Controller
{
    use ApiResponse;

    public function __construct(private GuestStays $stays, private PlanSuggestions $suggestions) {}

    public function index(): JsonResponse
    {
        $stays = GuestStay::with('guest:id,name')->orderBy('check_in')->orderBy('property')->orderBy('room')->get();

        return $this->successResponse([
            'stays' => $stays->map(fn (GuestStay $s) => $this->present($s))->values(),
            'properties' => $stays->groupBy(fn ($s) => trim($s->property))->map(fn ($group, $property) => [
                'property' => $property,
                'guests' => $group->pluck('guest_id')->unique()->count(),
                'rooms' => $this->stays->rooms($group)->count(),
                'couple_cost' => $this->stays->rooms($group->where('payer', 'couple'))->sum('cost'),
            ])->values(),
            // Hotels guests told us about on the guest site, for guests with no stay yet.
            'reported' => GuestTravelDetail::with('guest:id,name')->whereNotNull('hotel_name')
                ->whereNotIn('guest_id', $stays->pluck('guest_id'))->get()
                ->map(fn ($t) => ['guest' => $t->guest?->only(['id', 'name']), 'hotel' => $t->hotel_name,
                    'check_in' => $t->hotel_check_in?->toDateString(), 'check_out' => $t->hotel_check_out?->toDateString()])
                ->filter(fn ($r) => $r['guest'])->values(),
            'meal_plans' => GuestStay::MEAL_PLANS,
        ]);
    }

    /** Add a stay for one or more guests; several guests with a room name share that room. */
    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request, true);
        foreach (array_unique($data['guest_ids']) as $guestId) {
            GuestStay::create(['guest_id' => $guestId] + collect($data)->except('guest_ids')->all());
        }
        $this->changed();

        $n = count(array_unique($data['guest_ids']));

        return $this->createdResponse(['added' => $n], $n === 1 ? 'Stay added' : "{$n} stays added");
    }

    public function update(Request $request, GuestStay $stay): JsonResponse
    {
        $stay->update($this->validated($request, false));
        $this->changed();

        return $this->successResponse($this->present($stay->fresh('guest')), 'Saved');
    }

    public function destroy(GuestStay $stay): JsonResponse
    {
        $item = $stay->budget_item_id;
        $stay->delete();
        $this->changed();
        $this->stays->zeroUnused(collect([$item]));

        return $this->deletedResponse('Stay removed');
    }

    /** The room list for one property, as JSON or (format=csv) a spreadsheet file. */
    public function roomList(Request $request): JsonResponse|StreamedResponse
    {
        $property = (string) $request->validate(['property' => 'required|string|max:255'])['property'];
        $rooms = $this->stays->roomList($property);

        if ($request->query('format') !== 'csv') {
            return $this->successResponse(['property' => $property, 'rooms' => $rooms]);
        }

        $name = 'room-list-'.preg_replace('/[^a-z0-9]+/', '-', strtolower($property)).'.csv';

        return response()->streamDownload(function () use ($rooms) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['Room', 'Guests', 'Room type', 'Meal plan', 'Check-in', 'Check-out', 'Nights', 'Paid by']);
            foreach ($rooms as $r) {
                fputcsv($out, [$r['room'], implode(', ', $r['guests']), $r['room_type'], $r['meal_plan'], $r['check_in'], $r['check_out'], $r['nights'], ucfirst($r['payer'])]);
            }
            fclose($out);
        }, $name, ['Content-Type' => 'text/csv']);
    }

    private function changed(): void
    {
        $this->stays->syncBudget();
        $this->suggestions->refresh();
    }

    private function validated(Request $request, bool $creating): array
    {
        $wedding = CurrentWedding::id();

        return $request->validate([
            'guest_ids' => [$creating ? 'required' : 'prohibited', 'array', 'min:1', 'max:20'],
            'guest_ids.*' => ['integer', Rule::exists('guests', 'id')->where('wedding_id', $wedding)->whereNull('deleted_at')],
            'guest_id' => [$creating ? 'prohibited' : 'sometimes', 'integer', Rule::exists('guests', 'id')->where('wedding_id', $wedding)->whereNull('deleted_at')],
            'property' => [$creating ? 'required' : 'sometimes', 'string', 'max:255'],
            'room' => 'nullable|string|max:60',
            'room_type' => 'nullable|string|max:60',
            'meal_plan' => ['nullable', Rule::in(array_keys(GuestStay::MEAL_PLANS))],
            'check_in' => [$creating ? 'required' : 'sometimes', 'date'],
            'check_out' => [$creating ? 'required' : 'sometimes', 'date', 'after:check_in'],
            'payer' => ['sometimes', Rule::in(GuestStay::PAYERS)],
            'rate_per_night' => 'nullable|numeric|min:0|max:10000000',
            'notes' => 'nullable|string|max:1000',
        ]);
    }

    private function present(GuestStay $s): array
    {
        return [
            'id' => $s->id, 'guest' => $s->guest?->only(['id', 'name']), 'property' => $s->property, 'room' => $s->room,
            'room_type' => $s->room_type, 'meal_plan' => $s->meal_plan, 'check_in' => $s->check_in->toDateString(),
            'check_out' => $s->check_out->toDateString(), 'nights' => $s->nights(), 'payer' => $s->payer,
            'rate_per_night' => $s->rate_per_night, 'budget_item_id' => $s->budget_item_id, 'notes' => $s->notes,
        ];
    }
}
