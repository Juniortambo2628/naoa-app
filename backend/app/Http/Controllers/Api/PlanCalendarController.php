<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Bill;
use App\Models\Event;
use App\Models\GuestStay;
use App\Models\Task;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;

/**
 * The calendar: everything in the plan that has a date, in one list. Events
 * and ceremonies; to-dos (payments due and contract deadlines are to-dos
 * already, so they're marked as such); guests checking in; quotes expiring.
 * The page filters it by kind, event and person.
 */
class PlanCalendarController extends Controller
{
    use ApiResponse;

    public function index(): JsonResponse
    {
        $items = collect();

        foreach (Event::orderBy('event_date')->get() as $e) {
            if ($e->event_date) {
                $items->push(['kind' => 'event', 'date' => $e->event_date->toDateString(), 'time' => $e->event_time?->format('H:i'),
                    'title' => $e->name, 'detail' => $e->venue, 'event_id' => $e->id, 'person' => null, 'done' => false, 'link' => '/admin/dashboard/run-sheet']);
            }
        }

        foreach (Task::with('assignee:id,name')->whereNotNull('due_date')->get() as $t) {
            $kind = $t->payment_stage_id || ($t->budget_item_id && $t->category === 'budget') ? 'payment' : ($t->contract_id ? 'deadline' : 'task');
            $items->push(['kind' => $kind, 'date' => $t->due_date->toDateString(), 'time' => null, 'title' => $t->title,
                'detail' => $t->notes ? mb_strimwidth($t->notes, 0, 140, '…') : null, 'event_id' => null,
                'person' => $t->assignee ? ['id' => $t->assignee->id, 'name' => $t->assignee->name] : null,
                'done' => $t->completed_at !== null, 'link' => '/admin/dashboard/tasks']);
        }

        // One line per property per check-in day.
        foreach (GuestStay::with('guest:id,name')->get()->groupBy(fn ($s) => $s->check_in->toDateString().'|'.mb_strtolower(trim($s->property))) as $group) {
            $first = $group->first();
            $names = $group->pluck('guest.name')->filter();
            $items->push(['kind' => 'stay', 'date' => $first->check_in->toDateString(), 'time' => null,
                'title' => ($names->count() === 1 ? $names->first().' checks in at ' : $names->count().' guests check in at ').trim($first->property),
                'detail' => $names->count() > 1 ? $names->implode(', ') : null, 'event_id' => null, 'person' => null, 'done' => false, 'link' => '/admin/dashboard/stays']);
        }

        foreach (Bill::with('vendor:id,name')->where('kind', 'quote')->where('status', 'current')->whereNotNull('valid_until')->get() as $b) {
            $items->push(['kind' => 'deadline', 'date' => $b->valid_until->toDateString(), 'time' => null,
                'title' => ($b->vendor?->name ?? 'A vendor').'’s quote expires', 'detail' => null, 'event_id' => null,
                'person' => null, 'done' => false, 'link' => '/admin/dashboard/budget']);
        }

        return $this->successResponse([
            'items' => $items->sortBy(fn ($i) => $i['date'].' '.($i['time'] ?? '99:99'))->values(),
            'events' => Event::orderBy('event_date')->get(['id', 'name', 'event_date'])->map(fn ($e) => ['id' => $e->id, 'name' => $e->name]),
        ]);
    }
}
