<?php

namespace App\Services;

use App\Models\Account;
use App\Models\Event;
use App\Models\PageContent;
use App\Models\Revision;
use App\Models\Setting;
use App\Models\User;
use App\Models\Wedding;
use App\Tenancy\CurrentWedding;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Creates a wedding ready to use: its owner, its details in Settings, and a
 * starter version of every guest-site section (a section with no content row
 * is hidden), written in neutral words the couple then makes their own.
 */
class WeddingProvisioner
{
    /**
     * @param  array{partner_one: string, partner_two?: ?string, event_date?: ?string, venue_name?: ?string, venue_address?: ?string, slug?: ?string}  $details
     */
    public function create(User $owner, Account $account, array $details): Wedding
    {
        $names = implode(' & ', array_filter([trim($details['partner_one']), trim($details['partner_two'] ?? '')]));

        return DB::transaction(function () use ($owner, $account, $details, $names) {
            $wedding = Wedding::create([
                'account_id' => $account->id,
                'name' => $names,
                'slug' => $details['slug'] ?? Wedding::uniqueSlug($names),
                'event_date' => $details['event_date'] ?? null,
                'status' => Wedding::STATUS_ACTIVE,
                'event_type' => $details['event_type'] ?? 'wedding',
            ]);
            $owner->setRoleIn($wedding, User::ROLE_OWNER);
            // A planner's staff who work on all its weddings join this one too.
            $account->shareWithTeam($wedding);

            // Starter content isn't anyone's edit: keep it out of version history.
            Revision::pause();
            try {
                CurrentWedding::run($wedding, fn () => $this->seed($wedding, $owner, $details));
            } finally {
                Revision::resume();
            }

            return $wedding;
        });
    }

    private function seed(Wedding $wedding, User $owner, array $details): void
    {
        $settings = [
            'bride_name' => trim($details['partner_one']),
            'groom_name' => trim($details['partner_two'] ?? ''),
            'wedding_date' => $details['event_date'] ?? '',
            'venue_name' => $details['venue_name'] ?? '',
            'venue_address' => $details['venue_address'] ?? '',
            'rsvp_enabled' => 'true',
            'admin_email_notifications' => 'true',
            'admin_email' => $owner->email,
        ];
        foreach ($settings as $key => $value) {
            Setting::create(['key' => $key, 'value' => (string) $value]);
        }
        Setting::create(['key' => 'site_languages', 'value' => json_encode(config('naoa.default_site_languages'))]);

        // The wedding day: every guest is invited to it; traditional events are added around it.
        Event::create([
            'name' => 'Wedding day',
            'event_date' => $details['event_date'] ?? now()->toDateString(),
            'venue' => $details['venue_name'] ?? null,
            'is_main' => true,
            'visibility' => Event::VISIBILITY_PUBLIC,
        ]);

        foreach ($this->sections($wedding, $details) as $key => [$content, $visible]) {
            PageContent::create(['section_key' => $key, 'content' => $content, 'is_visible' => $visible]);
        }
    }

    /** @return array<string, array{0: array, 1: bool}> section => [content, visible] */
    private function sections(Wedding $wedding, array $details): array
    {
        $date = ! empty($details['event_date']) ? Carbon::parse($details['event_date']) : null;
        $deadline = $date?->copy()->subMonth()->format('F jS, Y');
        $venue = $details['venue_name'] ?? '';

        return [
            'home_hero' => [['subtitle' => 'We’re getting married', 'location' => $details['venue_address'] ?? $venue], true],
            'countdown' => [['title' => 'Counting down to our day', 'subtitle' => 'We can’t wait to celebrate with you'], true],
            'our_story' => [['title' => 'Our story', 'content' => 'Tell your guests how you met — you can write it in the Content Manager.', 'content_2' => '', 'quote' => ''], false],
            'events' => [['title' => 'The day', 'description' => 'Here’s how the celebration will unfold.', 'event_1_title' => 'Ceremony', 'event_1_location' => $venue], true],
            'gallery' => [['title' => 'Gallery'], true],
            'rsvp' => [[
                'title' => 'RSVP',
                'description' => 'Please let us know whether you can join us.',
                'deadline_text' => $deadline ? "Kindly reply by {$deadline}" : '',
                'page_title' => 'RSVP',
                'page_subtitle' => 'We can’t wait to celebrate with you!',
            ], true],
            'gifts' => [['title' => 'Gift registry', 'description' => 'Your presence is the greatest gift. If you’d like to give something, here are a few ideas.'], false],
            'programme_page' => [['title' => 'Programme', 'description' => 'The full schedule for the day.'], true],
            'songs_page' => [['title' => 'Song requests', 'description' => 'Help us fill the dance floor.'], false],
            'guestbook_page' => [['title' => 'Guestbook', 'description' => 'Leave us a message.'], false],
            'faqs' => [['title' => 'Questions & answers', 'description' => 'Everything you need to know.'], true],
            'contact' => [['title' => 'Get in touch', 'description' => 'Send us a message.'], true],
            'language_switcher' => [[], false],
            'footer' => [['message' => 'With love, '.$wedding->name, 'contact_email' => '', 'hashtag' => ''], true],
        ];
    }
}
