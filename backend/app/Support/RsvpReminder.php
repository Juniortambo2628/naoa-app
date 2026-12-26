<?php

namespace App\Support;

use App\Mail\RsvpReminderMail;
use App\Models\Event;
use App\Models\Guest;
use App\Tenancy\CurrentWedding;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Mail;
use Okjt\Kit\Messaging\Sms\Sms;
use Okjt\Kit\Messaging\WhatsApp\WhatsApp;

/**
 * One reminder to RSVP, only to a guest who asked for it: on the RSVP page
 * they give their own email address, or their WhatsApp number, and say yes.
 * The email and phone the couple typed are never used. It goes a week before the date to reply by (a month
 * before the wedding, as the invitation emails say), or two days after they
 * asked when that is later. What they gave goes as soon as it has been used,
 * or they have answered. WhatsApp is offered only once the `whatsapp` switch
 * is on and Meta's number is set up.
 */
class RsvpReminder
{
    /** Days are Kenyan, as the scheduler's. */
    public const TIMEZONE = 'Africa/Nairobi';

    public const EMAIL = 'email';

    public const WHATSAPP = 'whatsapp';

    private const DAYS_BEFORE_REPLY_BY = 7;

    private const DAYS_AFTER_ASKING = 2;

    public function __construct(private WhatsApp $whatsapp) {}

    /** @return list<string> how a guest can ask to be reminded, the first one suggested */
    public function ways(): array
    {
        return $this->whatsapp->isReady() ? [self::EMAIL, self::WHATSAPP] : [self::EMAIL];
    }

    public function canSend(Guest $guest): bool
    {
        return in_array($guest->reminder_via, $this->ways(), true);
    }

    public static function today(): Carbon
    {
        return Carbon::parse(now(self::TIMEZONE)->toDateString());
    }

    /** The current wedding's day, or null while it has none. */
    public static function weddingDay(): ?Carbon
    {
        try {
            return ($date = WeddingInfo::weddingDate()) !== '' ? Carbon::parse($date)->startOfDay() : null;
        } catch (\Throwable) {
            return null;
        }
    }

    /** The date to reply by: a month before the wedding. */
    public static function replyBy(): ?Carbon
    {
        return self::weddingDay()?->subMonthNoOverflow();
    }

    /** The day it goes to someone who asked (or asks now); null when that would be too late. */
    public static function dayFor(?Carbon $asked = null): ?Carbon
    {
        $replyBy = self::replyBy();
        $asked = $asked ? Carbon::parse($asked->copy()->tz(self::TIMEZONE)->toDateString()) : self::today();
        $day = $replyBy?->copy()->subDays(self::DAYS_BEFORE_REPLY_BY)->max($asked->addDays(self::DAYS_AFTER_ASKING));

        return $day && $day->lte($replyBy) ? $day : null;
    }

    /**
     * What the RSVP page shows this guest: whether they can ask, whether they
     * have and how, and the day it comes. Never the address or number: anyone with the
     * invitation's code sees this.
     *
     * @return array{open: bool, ways: list<string>, asked: bool, via: ?string, on: ?string}
     */
    public function forGuest(Guest $guest): array
    {
        $asked = $guest->reminder_agreed_at !== null && $guest->reminder_contact !== null;
        $day = self::dayFor($asked ? $guest->reminder_agreed_at : null);

        return [
            'open' => self::isWaitedFor($guest) && ! $guest->reminder_sent_at && ($asked || $day),
            'ways' => $this->ways(),
            'asked' => $asked,
            'via' => $asked ? $guest->reminder_via : null,
            'on' => $day?->toDateString(),
        ];
    }

    /** Invited to the wedding day and not answered yet (other events have their own dates and answers). */
    public static function isWaitedFor(Guest $guest): bool
    {
        return ! $guest->hasResponded() && $guest->isInvitedTo(Event::main());
    }

    /** Their own address or number, and their yes. */
    public function ask(Guest $guest, string $via, string $contact): void
    {
        $guest->forceFill(['reminder_via' => $via, 'reminder_contact' => $contact, 'reminder_agreed_at' => now()])->saveQuietly();
    }

    public function forget(Guest $guest): void
    {
        $guest->forceFill(['reminder_via' => null, 'reminder_contact' => null, 'reminder_agreed_at' => null])->saveQuietly();
    }

    /** Where a guest answers. */
    public static function link(Guest $guest): string
    {
        return WeddingInfo::siteUrl().'/rsvp/'.$guest->unique_code;
    }

    /** A WhatsApp number as the kit sends to it: Kenyan in any form, others with + and their country code. */
    public static function number(?string $phone): ?string
    {
        return ($digits = Sms::number($phone)) ? '+'.$digits : null;
    }

    /** Send this guest's reminder, once, and let their address or number go. */
    public function send(Guest $guest): void
    {
        $contact = $guest->reminder_contact;
        if ($guest->reminder_via === self::EMAIL) {
            Mail::to($contact)->send(new RsvpReminderMail($guest));
            $this->sent($guest);

            return;
        }
        $values = [
            WeddingInfo::coupleNames(),
            self::weddingDay()->format('j F Y'),
            self::replyBy()->format('j F Y'),
            self::link($guest),
        ];
        $this->sent($guest);
        $this->whatsapp->queue($contact, 'naoa_rsvp', $values, 'naoa_rsvp', $guest, self::words('naoa_rsvp', $values));
    }

    private function sent(Guest $guest): void
    {
        $guest->reminder_sent_at = now();
        $this->forget($guest);
    }

    /** The WhatsApp message as they read it. */
    public static function words(string $template, array $values): string
    {
        $places = [];
        foreach (array_values($values) as $i => $value) {
            $places['{{'.($i + 1).'}}'] = (string) $value;
        }

        return strtr((string) config("whatsapp.templates.{$template}.body"), $places);
    }

    /** Whether the current wedding's guests can be written to at all. */
    public static function weddingIsOpen(): bool
    {
        $wedding = CurrentWedding::get();

        return $wedding && $wedding->isActive() && $wedding->isPublished();
    }
}
