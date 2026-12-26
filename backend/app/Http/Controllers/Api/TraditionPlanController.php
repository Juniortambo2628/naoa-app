<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Models\Guest;
use App\Models\Setting;
use App\Models\Task;
use App\Support\Traditions;
use App\Traits\ApiResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/**
 * "Plan it with Naoa": turn the steps of a community's tradition the couple
 * chose into events — each with its details, a draft invitation, and to-dos —
 * and optionally invite the wedding-day list. Safe to run again: a step's
 * event is updated, never duplicated, and a design the couple has made is
 * never replaced.
 */
class TraditionPlanController extends Controller
{
    use ApiResponse;

    /** To-dos for each planned ceremony: [title, days before the event]. */
    public const TASKS = [
        ['Confirm the date for :name with both families', 30],
        ['Send the :name invitations', 21],
    ];

    public function store(Request $request, string $slug)
    {
        $tradition = Traditions::find($slug);
        abort_unless($tradition, 404, 'We don’t have that community’s traditions.');

        $plannable = collect($tradition['stages'])->filter(fn ($s) => $s['event'])->pluck('key')->all();
        $data = $request->validate([
            'stages' => 'required|array|min:1|max:20',
            'stages.*.key' => ['required', 'string', 'distinct', Rule::in($plannable)],
            'stages.*.name' => 'nullable|string|max:255',
            'stages.*.description' => 'nullable|string|max:2000',
            'stages.*.event_date' => 'required|date',
            'stages.*.event_time' => 'nullable|date_format:H:i',
            'stages.*.venue' => 'nullable|string|max:255',
            'stages.*.hosted_at' => ['nullable', Rule::in(Event::HOSTED_AT)],
            'stages.*.dress_code' => 'nullable|string|max:1000',
            'stages.*.bring' => 'nullable|array|max:20',
            'stages.*.bring.*' => 'string|max:200',
            'stages.*.design' => 'nullable|string|max:5000000',
            'stages.*.invite_everyone' => 'boolean',
        ], [
            'stages.*.key.in' => 'That step isn’t one we can plan for this community.',
            'stages.*.event_date.required' => 'Pick a date for each ceremony — you can change it later.',
        ]);

        $results = DB::transaction(fn () => collect($data['stages'])->map(fn ($input) => $this->plan($input))->all());

        $this->rememberTradition($slug);

        return $this->successResponse([
            'events' => $results,
            'tasks_added' => collect($results)->sum('tasks_added'),
        ], count($results).' '.(count($results) === 1 ? 'ceremony' : 'ceremonies').' planned');
    }

    /** @return array{id: int, name: string, stage_key: string, created: bool, design_saved: bool, invited: int, tasks_added: int} */
    private function plan(array $input): array
    {
        $stage = Traditions::stage($input['key']);
        $event = Event::where('stage_key', $stage['key'])->first();
        $created = ! $event;

        $details = array_filter([
            'name' => $input['name'] ?? null,
            'description' => $input['description'] ?? null,
            'event_date' => $input['event_date'],
            'event_time' => $input['event_time'] ?? null,
            'venue' => $input['venue'] ?? null,
            'hosted_at' => $input['hosted_at'] ?? null,
            'dress_code' => $input['dress_code'] ?? null,
            'bring' => $input['bring'] ?? null,
        ], fn ($v) => $v !== null);

        if ($created) {
            $event = Event::create($details + [
                'name' => $stage['name'],
                'description' => $stage['meaning'],
                'hosted_at' => $stage['event']['hostedAt'] ?? null,
                'dress_code' => $stage['event']['dressCode'] ?? null,
                'bring' => $stage['event']['bring'] ?? [],
                'tradition_slug' => $stage['tradition'],
                'stage_key' => $stage['key'],
                'sequence' => $stage['sequence'],
                'visibility' => Event::VISIBILITY_INVITED,
            ]);
        } else {
            $event->update($details);
        }

        $designSaved = false;
        if (! empty($input['design']) && ! $event->design('invitation')) {
            $event->saveDesign('invitation', $input['design'], $stage['key']);
            $designSaved = true;
        }

        $invited = 0;
        if (! empty($input['invite_everyone'])) {
            $invited = $event->invite(Guest::invitedTo(Event::main())->whereNull('parent_guest_id')->get());
        }

        return [
            'id' => $event->id,
            'name' => $event->name,
            'stage_key' => $stage['key'],
            'created' => $created,
            'design_saved' => $designSaved,
            'invited' => $invited,
            'tasks_added' => $this->addTasks($event),
        ];
    }

    /** The ceremony's to-dos, once each (by title), dated before it when that's still ahead. */
    private function addTasks(Event $event): int
    {
        $have = Task::pluck('title')->map(fn ($t) => mb_strtolower($t))->all();
        $order = (int) Task::max('order');
        $added = 0;

        foreach (self::TASKS as [$title, $daysBefore]) {
            $title = str_replace(':name', $event->name, $title);
            if (in_array(mb_strtolower($title), $have, true)) {
                continue;
            }
            $due = $event->event_date ? Carbon::parse($event->event_date)->subDays($daysBefore) : null;
            Task::create([
                'title' => $title,
                'category' => 'traditional',
                'priority' => 'high',
                'due_date' => $due && $due->isFuture() ? $due->toDateString() : null,
                'order' => ++$order,
            ]);
            $added++;
        }

        return $added;
    }

    /** The communities whose traditions the wedding follows (Setting `traditions`). */
    private function rememberTradition(string $slug): void
    {
        $current = json_decode((string) Setting::getValue('traditions', '[]'), true) ?: [];
        if (! in_array($slug, $current, true)) {
            Setting::updateOrCreate(['key' => 'traditions'], ['value' => json_encode([...$current, $slug])]);
        }
    }
}
