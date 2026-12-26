<?php

namespace App\Services\Plan;

use App\Models\Booking;
use App\Models\Contract;
use App\Models\Event;
use App\Models\ScheduleItem;
use Illuminate\Support\Collection;

/**
 * Checks each event's run-sheet against the contracts and against itself:
 *
 * - a vendor's slot outside the hours their contract books them for;
 * - music (a music vendor's slot) running past the venue's time for music to stop;
 * - one person given two slots at once (across events on the same day);
 * - a booked venue's house rules (from the terms the couple accepted):
 *   slots outside the venue's hours, breakdown after the venue's deadline,
 *   more guests than the booked space holds, and fewer guests than a
 *   vendor's minimum.
 *
 * Returns conflicts in ConflictDetector's shape, tied to their event, so
 * they show on the run-sheet as "Check" cards and can be dismissed.
 */
class RunSheetChecks
{
    /** A slot without an end time is taken to last this long. */
    private const DEFAULT_MINUTES = 15;

    /** @return array<string, array<string, mixed>> */
    public function find(Collection $contracts): array
    {
        $events = Event::with(['scheduleItems.owner.guest', 'scheduleItems.vendor.budgetItems'])->get();
        $found = [];

        foreach ($events as $event) {
            $sameDay = $contracts->filter(fn (Contract $c) => ! $c->event_date || ! $event->event_date || $c->event_date->isSameDay($event->event_date));

            foreach ($event->scheduleItems as $item) {
                if (! $item->vendor_id) {
                    continue;
                }
                [$start, $end] = $this->span($item);

                foreach ($sameDay->where('vendor_id', $item->vendor_id) as $contract) {
                    if (! $contract->service_start || ! $contract->service_end) {
                        continue;
                    }
                    $from = $this->minutes($contract->hhmm('service_start'));
                    $to = $this->minutes($contract->hhmm('service_end'));
                    if ($start < $from || $end > $to) {
                        $found["run_sheet_hours:{$item->id}:{$contract->id}"] = $this->conflict('run_sheet_vendor_hours', $event,
                            "{$item->vendor->name} is on the run-sheet outside their booked hours",
                            sprintf('“%s” is %s, but %s’s contract books them %s–%s. Agree the extra time (and any overtime charge) or move the slot.',
                                $item->title, $this->range($item), $item->vendor->name, $contract->hhmm('service_start'), $contract->hhmm('service_end')),
                            $contract);
                    }
                }

                if ($item->vendor->budgetItems->contains('category', 'music')) {
                    foreach ($sameDay->whereNotNull('music_off_by') as $venue) {
                        if ($end > $this->minutes($venue->hhmm('music_off_by'))) {
                            $found["run_sheet_curfew:{$item->id}:{$venue->id}"] = $this->conflict('run_sheet_curfew', $event,
                                'Music on the run-sheet goes past the venue’s time for music to stop',
                                sprintf('“%s” (%s) runs until %s, but %s’s rules say music must be off by %s.',
                                    $item->title, $item->vendor->name, $this->clock($end), $venue->vendor?->name ?? 'the venue', $venue->hhmm('music_off_by')),
                                $venue);
                        }
                    }
                }
            }
        }

        // One person in two places: slots owned by the same guest that overlap on the same day.
        $slots = $events->flatMap(fn (Event $e) => $e->scheduleItems->filter(fn ($i) => $i->owner?->guest_id)->map(fn ($i) => [$e, $i]))->values();
        foreach ($slots as $a => [$eventA, $itemA]) {
            foreach ($slots as $b => [$eventB, $itemB]) {
                if ($b <= $a || $itemA->owner->guest_id !== $itemB->owner->guest_id) {
                    continue;
                }
                if (! $eventA->event_date || ! $eventB->event_date || ! $eventA->event_date->isSameDay($eventB->event_date)) {
                    continue;
                }
                [$s1, $e1] = $this->span($itemA);
                [$s2, $e2] = $this->span($itemB);
                if ($s1 < $e2 && $s2 < $e1) {
                    $name = $itemA->owner->guest->name;
                    $found["run_sheet_overlap:{$itemA->id}:{$itemB->id}"] = $this->conflict('run_sheet_overlap', $eventA,
                        "{$name} has two slots at the same time",
                        sprintf('%s is down for “%s” (%s) and “%s” (%s%s). Give one of them to someone else.',
                            $name, $itemA->title, $this->range($itemA), $itemB->title, $this->range($itemB),
                            $eventA->id === $eventB->id ? '' : ', '.$eventB->name),
                        null);
                }
            }
        }

        return $found + $this->venueRules($events);
    }

    /** @return array<string, array<string, mixed>> */
    private function venueRules(Collection $events): array
    {
        $found = [];
        $bookings = Booking::whereIn('status', [Booking::ACCEPTED, Booking::CONFIRMED])->with('acceptance', 'storefront', 'space', 'event')->get();

        foreach ($bookings as $booking) {
            $snapshot = $booking->acceptance?->terms_snapshot;
            if (! $snapshot) {
                continue;
            }
            $name = $snapshot['storefront']['name'] ?? 'The venue';
            $event = $booking->event_id
                ? $events->firstWhere('id', $booking->event_id)
                : $events->first(fn (Event $e) => $booking->event_date && $e->event_date?->isSameDay($booking->event_date));
            $guests = max((int) $booking->guests, $event ? (int) $event->counts()['confirmed'] : 0);

            // A vendor's minimum guest number (caterers, venues).
            $minimum = (int) ($snapshot['terms']['guest_count']['minimum'] ?? 0);
            if ($minimum && $booking->guests && $booking->guests < $minimum) {
                $found["booking_minimum:{$booking->id}"] = $this->bookingConflict('booking_minimum', $event,
                    "{$name}’s minimum is {$minimum} guests",
                    sprintf('You booked %s for %d guests, but their terms charge for at least %d. Expect to pay for %d, or ask them to agree a lower number in writing.', $name, $booking->guests, $minimum, $minimum));
            }

            $rules = ($booking->storefront?->is_venue ? ($snapshot['terms']['house_rules'] ?? []) : []);
            if (! $rules) {
                continue;
            }

            // More guests than the booked space holds.
            $capacity = (int) max([0, ...array_filter($snapshot['space']['capacity'] ?? [], 'is_numeric')]);
            if ($capacity && $guests > $capacity) {
                $found["venue_capacity:{$booking->id}"] = $this->bookingConflict('venue_capacity', $event,
                    "More guests than {$snapshot['space']['name']} holds",
                    sprintf('%d guests are expected, but %s at %s holds at most %d. Book a bigger space or trim the list.', $guests, $snapshot['space']['name'], $name, $capacity));
            }

            if (! $event) {
                continue;
            }
            $from = ! empty($rules['hire_from']) ? $this->minutes($rules['hire_from']) : null;
            $until = ! empty($rules['hire_until']) ? $this->minutes($rules['hire_until']) : null;
            foreach ($event->scheduleItems as $item) {
                [$start, $end] = $this->span($item);
                if ($item->kind === 'breakdown') {
                    if (! empty($rules['breakdown_by']) && empty($rules['breakdown_next_day']) && $end > $this->minutes($rules['breakdown_by'])) {
                        $found["venue_breakdown:{$booking->id}:{$item->id}"] = $this->conflict('venue_breakdown', $event,
                            "Breakdown runs past {$name}’s deadline",
                            sprintf('“%s” is %s, but %s must be cleared by %s%s.', $item->title, $this->range($item), $name, $rules['breakdown_by'],
                                ! empty($rules['breakdown_penalty']) ? ' (late breakdown costs KES '.number_format($rules['breakdown_penalty']).')' : ''), null);
                    }

                    continue;
                }
                // The venue's own slots are checked against its contract hours above.
                if ($item->vendor_id && $item->vendor_id === $booking->vendor_id) {
                    continue;
                }
                if (($from !== null && $start < $from) || ($until !== null && $end > $until)) {
                    $found["venue_hours:{$booking->id}:{$item->id}"] = $this->conflict('venue_hours', $event,
                        "A slot falls outside {$name}’s hours",
                        sprintf('“%s” is %s, but the venue can be used %s–%s. Agree extra time with %s (and any overtime charge) or move the slot.',
                            $item->title, $this->range($item), $rules['hire_from'] ?? '…', $rules['hire_until'] ?? '…', $name), null);
                }
            }
        }

        return $found;
    }

    private function bookingConflict(string $kind, ?Event $event, string $title, string $message): array
    {
        return ['kind' => $kind, 'title' => $title, 'message' => $message, 'event_id' => $event?->id, 'budget_item_id' => null, 'sources' => []];
    }

    private function conflict(string $kind, Event $event, string $title, string $message, ?Contract $contract): array
    {
        return [
            'kind' => $kind, 'title' => $title, 'message' => $message, 'event_id' => $event->id, 'budget_item_id' => null,
            'sources' => $contract ? [['document_id' => $contract->document_id, 'name' => $contract->document?->original_name]] : [],
        ];
    }

    /** @return array{0: int, 1: int} start and end in minutes into the event day */
    private function span(ScheduleItem $item): array
    {
        $start = $this->minutes($item->hhmm('start_time'));
        $end = $item->end_time ? $this->minutes($item->hhmm('end_time')) : $start + self::DEFAULT_MINUTES;

        return [$start, $end < $start ? $end + 24 * 60 : $end];
    }

    private function range(ScheduleItem $item): string
    {
        return $item->end_time ? $item->hhmm('start_time').'–'.$item->hhmm('end_time') : 'at '.$item->hhmm('start_time');
    }

    /** Minutes into the event day; the small hours count as the night before running on. */
    private function minutes(string $hhmm): int
    {
        [$h, $m] = array_map('intval', explode(':', $hhmm));

        return ($h < 6 ? $h + 24 : $h) * 60 + $m;
    }

    private function clock(int $minutes): string
    {
        return sprintf('%02d:%02d', intdiv($minutes, 60) % 24, $minutes % 60);
    }
}
