<?php

namespace App\Services\Plan;

use App\Models\Event;
use App\Models\Guest;
use App\Models\GuestStay;
use App\Models\Vendor;
use App\Models\WeddingRole;
use App\Services\Documents\ConflictDetector;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

/**
 * Turns a confirmed programme, room list or key-persons sheet into the plan:
 * people become wedding-team roles, rooms become guest stays, timed items
 * become run-sheet slots. Names are matched to the guest list; names that
 * aren't on it are added as guests only when the person says so. Applying
 * the same document again adds nothing twice.
 */
class PlanApplier
{
    /** Role words in documents → a WeddingRole role (first match wins; order matters). */
    private const ROLE_WORDS = [
        '/maid of hono|matron of hono|best ?man|brides ?maid|groom ?s ?man|groomsm|flower girl|page ?boy|ring bearer|bridal party/' => 'bridal_party',
        '/lead usher|head usher|chief usher/' => 'lead_usher',
        '/usher/' => 'usher',
        '/\bmc\b|m\.c\.|master of ceremon|emcee/' => 'mc',
        '/transport|driver|logistics/' => 'transport',
        '/gift/' => 'gift_table',
        '/cake/' => 'cake_matron',
        '/vote of thanks/' => 'vote_of_thanks',
        '/prayer|pastor|reverend|\brev\b|priest|officiant|blessing/' => 'prayer',
        '/speech|speaker|toast/' => 'speech',
        '/point of contact|contact person|family contact|family rep|spokes/' => 'family_contact',
        '/committee|chair|treasurer|secretary/' => 'committee',
    ];

    private const TITLES = ['mr', 'mrs', 'ms', 'miss', 'dr', 'prof', 'rev', 'pastor', 'bishop', 'hon', 'eng', 'aunty', 'auntie', 'uncle', 'mama', 'baba', 'mzee', 'cucu', 'shosh'];

    public function __construct(private ConflictDetector $conflicts, private GuestStays $stays, private PlanSuggestions $suggestions) {}

    /**
     * What applying would do, for the review screen: each name with the guest
     * it matches (or none), the event the programme goes to, vendors found.
     */
    public function preview(array $fields): array
    {
        $plan = $fields['plan'];
        $guests = Guest::get(['id', 'name']);
        $names = collect($plan['people'])->pluck('name')
            ->merge(collect($plan['rooms'])->pluck('guest_names')->flatten())
            ->merge(collect($plan['slots'])->pluck('person_name'))
            ->filter()->unique(fn ($n) => $this->key($n))->values();
        $event = $this->event($plan);

        return [
            'names' => $names->map(fn ($n) => ['name' => $n, 'guest' => $this->guest($n, $guests)?->only(['id', 'name'])])->values()->all(),
            'event' => $plan['slots'] ? ($event ? ['id' => $event->id, 'name' => $event->name] : null) : null,
            'roles' => collect($plan['people'])->map(fn ($p) => ['name' => $p['name'], 'role_label' => $p['role_label'], 'role' => $this->role($p['role_label'])[0]])->all(),
        ];
    }

    /** @return array{roles: int, stays: int, slots: int, guests_added: int, unmatched: list<string>} */
    public function apply(array $fields, bool $addMissingGuests): array
    {
        $plan = $fields['plan'];
        $guests = Guest::get(['id', 'name', 'phone']);
        $out = ['roles' => 0, 'stays' => 0, 'slots' => 0, 'guests_added' => 0, 'unmatched' => []];

        $find = function (string $name, ?string $phone = null) use (&$guests, $addMissingGuests, &$out): ?Guest {
            $guest = $this->guest($name, $guests);
            if (! $guest && $addMissingGuests) {
                $guest = Guest::create(['name' => $this->displayName($name), 'phone' => $phone, 'group' => 'Wedding team']);
                $guests->push($guest);
                $out['guests_added']++;
            }
            if (! $guest) {
                $out['unmatched'][] = $name;
            } elseif ($phone && ! $guest->phone) {
                $guest->update(['phone' => $phone]);
            }

            return $guest;
        };

        // The role this document gives each person, so their slots use it.
        $fromDocument = [];
        foreach ($plan['people'] as $person) {
            $guest = $find($person['name'], $person['phone']);
            if (! $guest) {
                continue;
            }
            [$role, $title] = $this->role($person['role_label']);
            $eventId = $person['event_name'] ? $this->eventByName($person['event_name'])?->id : null;
            $made = $fromDocument[$guest->id] = WeddingRole::firstOrCreate(
                ['guest_id' => $guest->id, 'role' => $role, 'title' => $title, 'event_id' => $eventId],
                ['side' => $person['side'] ?? $this->side($person['role_label']), 'order' => (int) WeddingRole::max('order') + 1],
            );
            $out['roles'] += $made->wasRecentlyCreated ? 1 : 0;
        }

        foreach ($plan['rooms'] as $room) {
            $property = $room['property'] ?? $plan['property'];
            if (! $property) {
                continue;
            }
            foreach ($room['guest_names'] as $name) {
                $guest = $find($name);
                if (! $guest) {
                    continue;
                }
                $made = GuestStay::firstOrCreate(
                    ['guest_id' => $guest->id, 'property' => $property, 'check_in' => $room['check_in']],
                    ['room' => $room['room'], 'room_type' => $room['room_type'], 'meal_plan' => $room['meal_plan'],
                        'check_out' => $room['check_out'], 'payer' => $room['payer'] ?? 'guest'],
                );
                $out['stays'] += $made->wasRecentlyCreated ? 1 : 0;
            }
        }

        if ($plan['slots']) {
            $event = $this->event($plan) ?? Event::main();
            $vendors = Vendor::get(['id', 'name']);
            $order = (int) $event->scheduleItems()->max('order');
            foreach ($plan['slots'] as $slot) {
                if ($event->scheduleItems()->where('title', $slot['title'])->where('start_time', 'like', $slot['start_time'].'%')->exists()) {
                    continue;
                }
                $owner = null;
                if ($slot['person_name'] && ($guest = $find($slot['person_name']))) {
                    // The role the slot names, else the one this document gives them, else their first.
                    $owner = ($slot['role_label'] ? WeddingRole::where('guest_id', $guest->id)->where('role', $this->role($slot['role_label'])[0])->first() : null)
                        ?? ($fromDocument[$guest->id] ?? null)
                        ?? WeddingRole::where('guest_id', $guest->id)->orderBy('id')->first();
                    if (! $owner && $slot['role_label']) {
                        [$role, $title] = $this->role($slot['role_label']);
                        $owner = WeddingRole::create(['guest_id' => $guest->id, 'role' => $role, 'title' => $title, 'event_id' => $event->id]);
                        $out['roles']++;
                    }
                }
                $vendorKey = $slot['vendor_name'] ? Vendor::matchKey($slot['vendor_name']) : '';
                $vendor = strlen($vendorKey) >= 3 ? $vendors->first(fn ($v) => ($k = Vendor::matchKey($v->name)) !== '' && (str_contains($k, $vendorKey) || str_contains($vendorKey, $k))) : null;

                $event->scheduleItems()->create([
                    'title' => $slot['title'], 'start_time' => $slot['start_time'], 'end_time' => $slot['end_time'],
                    'location' => $slot['location'], 'kind' => $slot['kind'], 'order' => ++$order,
                    'wedding_role_id' => $owner?->id, 'vendor_id' => $vendor?->id,
                    // A name we couldn't place is kept on the slot so nothing is lost.
                    'description' => ! $owner && $slot['person_name'] ? 'With '.$slot['person_name'] : null,
                ]);
                $out['slots']++;
            }
        }

        $out['unmatched'] = array_values(array_unique($out['unmatched']));
        $this->stays->syncBudget();
        $this->conflicts->run();
        $this->suggestions->refresh();

        return $out;
    }

    /** The role for a label: [role, title]. Specific titles ("Maid of honour", "Treasurer") are kept. */
    public function role(?string $label): array
    {
        $l = mb_strtolower((string) $label);
        foreach (self::ROLE_WORDS as $pattern => $role) {
            if (preg_match($pattern, $l)) {
                $title = match ($role) {
                    'bridal_party', 'committee' => preg_match('/^(bridal party|committee( member)?)$/', trim($l)) ? null : $this->titleCase($label),
                    default => null,
                };

                return [$role, $title];
            }
        }

        return ['custom', $label ? $this->titleCase($label) : 'Helper'];
    }

    private function side(?string $label): ?string
    {
        $l = mb_strtolower((string) $label);

        return str_contains($l, 'bride') ? 'bride' : (str_contains($l, 'groom') && ! str_contains($l, 'groomsm') ? 'groom' : null);
    }

    /**
     * The guest a written name refers to: the same name; or every word of the
     * written name in the guest's name (so "Akinyi" or "Akinyi A." finds
     * "Akinyi Achieng" when she's the only one). Titles like "Uncle" and
     * "Mrs" are ignored. Ambiguous names match no one.
     */
    public function guest(string $name, Collection $guests): ?Guest
    {
        $key = $this->key($name);
        if ($key === '') {
            return null;
        }
        $exact = $guests->filter(fn ($g) => $this->key($g->name) === $key);
        if ($exact->count() === 1) {
            return $exact->first();
        }
        $words = explode(' ', $key);
        $partial = $guests->filter(function ($g) use ($words) {
            $theirs = explode(' ', $this->key($g->name));

            return collect($words)->every(fn ($w) => collect($theirs)->contains(fn ($t) => $t === $w || (strlen($w) === 1 && str_starts_with($t, $w))));
        });

        return $partial->count() === 1 ? $partial->first() : null;
    }

    private function key(?string $name): string
    {
        $words = explode(' ', (string) Str::of((string) $name)->lower()->ascii()->replaceMatches('/[^a-z ]+/', ' ')->squish());

        return implode(' ', array_values(array_filter($words, fn ($w) => $w !== '' && ! in_array($w, self::TITLES, true))));
    }

    /** "UNCLE PETER" → "Uncle Peter" (documents often shout); mixed case is kept as written. */
    private function displayName(string $name): string
    {
        return $name === mb_strtoupper($name) ? $this->titleCase($name) : trim($name);
    }

    private function titleCase(string $text): string
    {
        $text = trim($text);

        return $text === mb_strtoupper($text) || $text === mb_strtolower($text) ? Str::ucfirst(mb_strtolower($text)) : $text;
    }

    private function event(array $plan): ?Event
    {
        if ($plan['event_name'] && ($e = $this->eventByName($plan['event_name']))) {
            return $e;
        }
        if ($plan['event_date']) {
            $sameDay = Event::whereDate('event_date', $plan['event_date'])->get();
            if ($sameDay->count() === 1) {
                return $sameDay->first();
            }
            if ($main = $sameDay->firstWhere('is_main', true)) {
                return $main;
            }
        }

        return null;
    }

    private function eventByName(string $name): ?Event
    {
        $key = mb_strtolower(trim($name));
        $events = Event::get();

        return $events->first(fn ($e) => mb_strtolower($e->name) === $key)
            ?? $events->first(fn ($e) => str_contains($key, mb_strtolower($e->name)) || str_contains(mb_strtolower($e->name), $key));
    }
}
