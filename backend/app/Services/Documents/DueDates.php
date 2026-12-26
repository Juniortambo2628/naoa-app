<?php

namespace App\Services\Documents;

use Illuminate\Support\Carbon;

/**
 * When a payment stage or contract deadline falls due. Most are set relative
 * to the event ("a week before", "on the day", "8 weeks after"), so the date
 * is worked out from the event date and can follow it if the wedding moves.
 */
class DueDates
{
    public const RULES = ['on_signing', 'fixed_date', 'before_event', 'on_the_day', 'after_event', 'on_delivery'];

    /** YYYY-MM-DD, or null when it can't be known yet (no event date, or "on delivery" without a period). */
    public static function resolve(string $rule, ?int $offsetDays, ?string $fixedDate, ?string $eventDate): ?string
    {
        $event = $eventDate ? Carbon::parse($eventDate) : null;

        return match ($rule) {
            'on_signing', 'fixed_date' => $fixedDate,
            'before_event' => $event?->copy()->subDays($offsetDays ?? 0)->toDateString(),
            'on_the_day' => $event?->toDateString(),
            'after_event' => $event?->copy()->addDays($offsetDays ?? 0)->toDateString(),
            'on_delivery' => $offsetDays !== null ? $event?->copy()->addDays($offsetDays)->toDateString() : $fixedDate,
            default => $fixedDate,
        };
    }

    /** Whether the date moves with the event. */
    public static function followsEvent(string $rule): bool
    {
        return in_array($rule, ['before_event', 'on_the_day', 'after_event', 'on_delivery'], true);
    }
}
