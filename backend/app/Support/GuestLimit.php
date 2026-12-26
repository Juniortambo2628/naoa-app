<?php

namespace App\Support;

use App\Exceptions\GuestLimitExceededException;
use App\Models\Event;
use App\Models\EventGuest;
use App\Models\Setting;

/**
 * The maximum number of guests per event, set on the admin Settings page
 * (Guests card). Every guest invited to the event counts — plus-ones
 * included — since each is a seat. Without an event, the main event.
 * An empty or zero `guest_limit` setting means no limit.
 */
class GuestLimit
{
    public const SETTING_KEY = 'guest_limit';

    public static function limit(): ?int
    {
        $value = (int) Setting::getValue(self::SETTING_KEY, 0);

        return $value > 0 ? $value : null;
    }

    /** Guests (not deleted) invited to $event. */
    public static function count(?Event $event = null): int
    {
        $event ??= Event::main();

        return EventGuest::where('event_id', $event->id)->whereHas('guest')->count();
    }

    /** Guests that can still be added to $event, or null when there is no limit. */
    public static function remaining(?Event $event = null): ?int
    {
        $limit = self::limit();

        return $limit === null ? null : max(0, $limit - self::count($event));
    }

    /**
     * Throw if inviting $adding more guests to $event would go over the limit.
     *
     * @throws GuestLimitExceededException
     */
    public static function ensureCanAdd(int $adding = 1, ?Event $event = null): void
    {
        $limit = self::limit();
        if ($limit === null || $adding <= 0) {
            return;
        }

        $event ??= Event::main();
        $count = self::count($event);
        if ($count + $adding > $limit) {
            throw new GuestLimitExceededException($limit, $count, $adding, $event->is_main ? null : $event->name);
        }
    }
}
