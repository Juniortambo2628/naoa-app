<?php

namespace App\Services;

use App\Models\Task;
use App\Models\Wedding;
use Illuminate\Support\Carbon;

/**
 * A starter checklist for a Kenyan wedding, from the first family visit to
 * the thank-yous. Each task is dated by how long before the wedding it is
 * usually done (negative = after); without a wedding date, tasks are undated.
 */
class SuggestedTasks
{
    /** [title, category, days before the wedding, priority] */
    public const TASKS = [
        ['Agree on a total budget together', 'budget', 365, 'high'],
        ['Draft the guest list with both families', 'guests', 330, 'normal'],
        ['Plan the first visit between the families', 'traditional', 330, 'high'],
        ['Read up on both families’ marriage customs', 'traditional', 320, 'normal'],
        ['Choose the dates for the traditional ceremonies', 'traditional', 300, 'high'],
        ['Book the venue', 'vendors', 300, 'high'],
        ['Form the wedding committee and agree who does what', 'general', 270, 'normal'],
        ['Book the photographer and videographer', 'vendors', 240, 'normal'],
        ['Book the caterer', 'vendors', 210, 'high'],
        ['Send save-the-dates', 'guests', 180, 'normal'],
        ['Order the wedding outfits', 'attire', 150, 'normal'],
        ['Check the notice period with your church or the registrar', 'legal', 120, 'high'],
        ['Book décor, music and transport', 'vendors', 120, 'normal'],
        ['Design and send the invitations', 'guests', 90, 'high'],
        ['Buy the rings', 'attire', 60, 'normal'],
        ['Chase the guests who haven’t replied', 'guests', 30, 'normal'],
        ['Give the caterer final numbers', 'vendors', 21, 'high'],
        ['Finish the seating plan', 'day-of', 14, 'normal'],
        ['Confirm every supplier and settle balances due', 'budget', 7, 'high'],
        ['Brief the ushers on welcoming guests at the gate', 'day-of', 3, 'normal'],
        ['Register a customary marriage with the Registrar (within three months)', 'legal', -30, 'high'],
        ['Send thank-you notes for gifts', 'after', -14, 'normal'],
    ];

    /** @return int how many tasks were added */
    public function addTo(?Wedding $wedding): int
    {
        $have = Task::pluck('title')->map(fn ($t) => mb_strtolower($t))->all();
        $date = $wedding?->event_date;
        $order = (int) Task::max('order');
        $added = 0;

        foreach (self::TASKS as [$title, $category, $daysBefore, $priority]) {
            if (in_array(mb_strtolower($title), $have, true)) {
                continue;
            }
            $due = $date ? Carbon::parse($date)->subDays($daysBefore) : null;
            Task::create([
                'title' => $title,
                'category' => $category,
                'priority' => $priority,
                // Past due already? Leave it undated rather than overdue on day one.
                'due_date' => $due && $due->isFuture() ? $due->toDateString() : null,
                'order' => ++$order,
            ]);
            $added++;
        }

        return $added;
    }
}
