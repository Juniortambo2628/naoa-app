<?php

namespace App\Support;

use App\Models\PageContent;
use App\Models\Setting;
use App\Tenancy\CurrentWedding;

/**
 * Backend single source of truth for the current wedding's details, mirroring
 * frontend/src/utils/weddingInfo.js. Values are read Settings-first (the admin
 * Settings page › Wedding Details card), then the legacy Content Manager values,
 * then the canonical defaults — so emails and the calendar never show stale
 * hardcoded couple names, dates or venues.
 */
class WeddingInfo
{
    /** Resolve a possibly-localized content value ({en: ...} or string). */
    protected static function localized($val): ?string
    {
        if ($val === null || $val === '') {
            return null;
        }
        if (is_array($val)) {
            return $val['en'] ?? (reset($val) ?: null);
        }

        return (string) $val;
    }

    protected static function content(string $section, string $field)
    {
        $row = PageContent::where('section_key', $section)->first();

        return $row?->content[$field] ?? null;
    }

    public static function brideName(string $default = ''): string
    {
        return Setting::getValue('bride_name')
            ?: (self::localized(self::content('our_story', 'bride_name')) ?: $default);
    }

    public static function groomName(string $default = ''): string
    {
        return Setting::getValue('groom_name')
            ?: (self::localized(self::content('our_story', 'groom_name')) ?: $default);
    }

    /** "Amina & Tom"; falls back to the wedding's own name, then $default. */
    public static function coupleNames(?string $default = null): string
    {
        $names = array_filter([self::brideName(), self::groomName()]);
        if ($names) {
            return implode(' & ', $names);
        }

        return self::localized(self::content('footer', 'couple_names'))
            ?: (CurrentWedding::get()?->name ?: ($default ?? 'Our wedding'));
    }

    /** "A & T" for the email footer monogram. */
    public static function initials(): string
    {
        $names = array_filter([self::brideName(), self::groomName()]);

        return $names ? implode(' & ', array_map(fn ($n) => mb_strtoupper(mb_substr(trim($n), 0, 1)), $names)) : '♥';
    }

    /**
     * The wedding's guest site: its own domain when set (Settings › public
     * URL), else naoa's /w/{slug}. Every link a guest or planner receives
     * starts here.
     */
    public static function siteUrl(): string
    {
        $url = Setting::getValue('public_url') ?: CurrentWedding::get()?->url() ?: config('app.frontend_url');

        return rtrim((string) $url, '/');
    }

    /** The dashboard, e.g. adminUrl('/enquiries'). */
    public static function adminUrl(string $path = ''): string
    {
        return self::siteUrl().'/admin/dashboard'.$path;
    }

    /**
     * Where the wedding's own notices go (RSVPs, flight changes): the
     * Settings › notification email (comma-separated allowed), else its owners.
     *
     * @return list<string>
     */
    public static function plannerEmails(): array
    {
        $configured = array_values(array_filter(array_map('trim', explode(',', (string) Setting::getValue('admin_email')))));
        if ($configured) {
            return $configured;
        }

        return CurrentWedding::get()?->members()->wherePivot('role', \App\Models\User::ROLE_OWNER)->pluck('email')->all() ?? [];
    }

    /** Download link for an .ics file of the wedding. */
    public static function calendarUrl(string $date, string $venue, string $title): string
    {
        return rtrim(config('app.url'), '/').'/api/calendar/ics?'.http_build_query(['date' => $date, 'venue' => $venue, 'title' => $title]);
    }

    /** Machine-readable ISO wedding date. */
    public static function weddingDate(?string $default = null): string
    {
        return Setting::getValue('wedding_date')
            ?: (self::localized(self::content('countdown', 'wedding_date'))
                ?: ($default ?? CurrentWedding::get()?->event_date?->toDateString() ?? ''));
    }

    /** "June 12th, 2027" for emails, or that it's to be confirmed: an empty date parses as today. */
    public static function weddingDateText(): string
    {
        $date = self::weddingDate();

        return $date === '' ? 'Date to be confirmed' : \Carbon\Carbon::parse($date)->format('F jS, Y');
    }

    public static function venueName(string $default = ''): string
    {
        return Setting::getValue('venue_name')
            ?: (self::localized(self::content('home_hero', 'venue')) ?: $default);
    }

    public static function venueAddress(string $default = ''): string
    {
        return Setting::getValue('venue_address')
            ?: (self::localized(self::content('home_hero', 'location')) ?: $default);
    }
}
