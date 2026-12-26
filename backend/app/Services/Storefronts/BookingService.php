<?php

namespace App\Services\Storefronts;

use App\Mail\BookingAgreement;
use App\Models\Booking;
use App\Models\BudgetItem;
use App\Models\Contract;
use App\Models\Event;
use App\Models\Storefront;
use App\Models\StorefrontService;
use App\Models\Task;
use App\Models\TermsAcceptance;
use App\Models\User;
use App\Models\Vendor;
use App\Models\VenueSpace;
use App\Services\Documents\ConflictDetector;
use App\Services\Documents\DueDates;
use App\Services\Documents\ScheduleSync;
use App\Tenancy\CurrentWedding;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Booking a storefront from the current wedding.
 *
 * Accepting the storefront's terms makes the booking and records the
 * acceptance (the exact terms version, a copy of its wording, who, when and
 * from where). The wedding's address book gets the vendor (linked to the
 * storefront, with its payment methods so payment messages match), the budget
 * gets a line, and the line gets a contract built from the terms: the payment
 * stages with due dates, the venue's hours and music cut-off, and to-dos for
 * the rules that need action (final numbers, caterer insurance, set-up,
 * breakdown). A PDF of the agreement goes to both sides straight away.
 */
class BookingService
{
    /** Storefront category → budget category. */
    private const BUDGET_CATEGORY = [
        'venue' => 'venue', 'catering' => 'catering', 'cake' => 'catering', 'photography' => 'photography', 'music' => 'music',
        'mc' => 'music', 'decor' => 'decor', 'makeup' => 'beauty', 'transport' => 'transport', 'attire' => 'attire',
    ];

    public function __construct(private ScheduleSync $schedule, private ConflictDetector $conflicts, private StorefrontPresenter $present) {}

    /**
     * @param  array{terms_id: int, service_id?: ?int, package?: ?string, space_id?: ?int, event_id?: ?int, price?: ?float, guests?: ?int, start_time?: ?string, end_time?: ?string, delivery_date: string, notes?: ?string}  $data
     */
    public function accept(Storefront $storefront, array $data, User $user, ?string $ip, ?string $agent): Booking
    {
        [$terms, $service, $space, $event] = $this->resolve($storefront, $data);
        $wedding = CurrentWedding::get();
        $eventDate = $event?->event_date?->toDateString() ?? $wedding?->event_date?->toDateString();
        $package = $service && ! empty($data['package']) ? collect($service->packages ?? [])->firstWhere('name', $data['package']) : null;
        $price = $this->price($data['price'] ?? null, $service, $package, $space);
        if ($price <= 0) {
            throw new HttpException(422, 'Enter the agreed price.');
        }

        $booking = DB::transaction(function () use ($storefront, $data, $user, $ip, $agent, $terms, $service, $space, $event, $eventDate, $package, $price, $wedding) {
            $vendor = $this->vendor($storefront);
            $item = BudgetItem::create([
                'category' => self::BUDGET_CATEGORY[$service?->category ?? ($storefront->is_venue ? 'venue' : 'other')] ?? 'other',
                'name' => trim(($service?->name ?? 'Booking').($package ? " ({$package['name']})" : '').($space ? " – {$space->name}" : '')." – {$vendor->name}"),
                'vendor' => $vendor->name,
                'vendor_phone' => $vendor->phone,
                'estimated' => $price,
                'actual' => $price,
                'order' => (int) BudgetItem::max('order') + 1,
            ]);
            $item->forceFill(['vendor_id' => $vendor->id])->save();

            $rules = $terms->house_rules ?? [];
            $contract = Contract::create([
                'vendor_id' => $vendor->id,
                'budget_item_id' => $item->id,
                'value' => $price,
                'currency' => 'KES',
                'signed' => true,
                'event_date' => $eventDate,
                'follows_wedding_date' => $eventDate === $wedding?->event_date?->toDateString(),
                'service_start' => $data['start_time'] ?? ($storefront->is_venue ? ($rules['hire_from'] ?? null) : null),
                'service_end' => $data['end_time'] ?? ($storefront->is_venue ? ($rules['hire_until'] ?? null) : null),
                'music_off_by' => $storefront->is_venue && empty($rules['no_music_cutoff']) ? ($rules['music_off_by'] ?? null) : null,
                'deadlines' => $this->deadlines($storefront, $terms->toArray(), $vendor->name, $data['delivery_date'], $eventDate),
            ]);

            $deposit = (float) ($terms->refundable_deposit ?? 0);
            foreach (array_values($terms->payment_stages ?? []) as $i => $stage) {
                $refundable = (bool) ($stage['refundable'] ?? false);
                $amount = $refundable ? $deposit : round($price * (float) $stage['percent'] / 100, 2);
                $fixed = match ($stage['due_rule']) {
                    'on_signing' => now()->toDateString(),
                    'on_delivery' => $data['delivery_date'],
                    default => null,
                };
                $contract->stages()->create([
                    'budget_item_id' => $item->id,
                    'label' => $stage['label'],
                    'percent' => $refundable ? 0 : (float) $stage['percent'],
                    'amount' => $amount,
                    'due_rule' => $stage['due_rule'],
                    'due_offset_days' => $stage['offset_days'] ?? null,
                    'due_date' => DueDates::resolve($stage['due_rule'], $stage['offset_days'] ?? null, $fixed, $eventDate),
                    'refundable' => $refundable,
                    'order' => $i,
                ]);
            }
            foreach ($contract->deadlines as $deadline) {
                Task::create([
                    'title' => $deadline['label'],
                    'category' => 'vendors',
                    'priority' => 'normal',
                    'due_date' => DueDates::resolve($deadline['due_rule'], $deadline['offset_days'], $deadline['date'], $eventDate),
                    'budget_item_id' => $item->id,
                    'contract_id' => $contract->id,
                    'due_rule' => $deadline['due_rule'],
                    'due_offset_days' => $deadline['offset_days'],
                    'created_by' => $user->id,
                    'order' => (int) Task::max('order') + 1,
                ]);
            }

            $booking = Booking::create([
                'storefront_id' => $storefront->id,
                'storefront_service_id' => $service?->id,
                'package' => $package['name'] ?? null,
                'venue_space_id' => $space?->id,
                'event_id' => $event?->id,
                'vendor_id' => $vendor->id,
                'budget_item_id' => $item->id,
                'contract_id' => $contract->id,
                'status' => Booking::ACCEPTED,
                'price' => $price,
                'guests' => $data['guests'] ?? null,
                'event_date' => $eventDate,
                'start_time' => $data['start_time'] ?? null,
                'end_time' => $data['end_time'] ?? null,
                'delivery_date' => $data['delivery_date'],
                'notes' => $data['notes'] ?? null,
                'booked_by' => $user->id,
            ]);

            TermsAcceptance::create([
                'booking_id' => $booking->id,
                'storefront_id' => $storefront->id,
                'storefront_terms_id' => $terms->id,
                'user_id' => $user->id,
                'decision' => 'accepted',
                'terms_snapshot' => $this->snapshot($storefront, $terms, $service, $package, $space, $event, $booking, $user),
                'ip' => $ip,
                'user_agent' => $agent ? mb_substr($agent, 0, 191) : null,
            ]);

            $this->schedule->sync($item->fresh(), $user->id);

            return $booking;
        });

        $this->conflicts->run();
        $this->sendAgreement($booking->fresh('acceptance'));

        return $booking->fresh(['acceptance', 'storefront']);
    }

    /** Declining is recorded too: which terms were shown and turned down, by whom. */
    public function decline(Storefront $storefront, int $termsId, User $user, ?string $ip, ?string $agent): TermsAcceptance
    {
        $terms = $storefront->currentTerms()->first();
        if (! $terms || $terms->id !== $termsId) {
            throw new HttpException(409, 'These terms have changed. Read the current terms again.');
        }

        return TermsAcceptance::create([
            'storefront_id' => $storefront->id, 'storefront_terms_id' => $terms->id, 'user_id' => $user->id, 'decision' => 'declined',
            'terms_snapshot' => ['terms' => $this->present->terms($terms), 'storefront' => ['name' => $storefront->displayName()]],
            'ip' => $ip, 'user_agent' => $agent ? mb_substr($agent, 0, 191) : null,
        ]);
    }

    /** The PDF copy of the agreement (made once, kept with the acceptance). */
    public function pdf(TermsAcceptance $acceptance): string
    {
        if ($acceptance->pdf_path && Storage::disk('local')->exists($acceptance->pdf_path)) {
            return Storage::disk('local')->get($acceptance->pdf_path);
        }
        $bytes = Pdf::loadView('pdf.booking-agreement', ['s' => $acceptance->terms_snapshot, 'acceptance' => $acceptance])->output();
        $path = "agreements/{$acceptance->wedding_id}/booking-{$acceptance->booking_id}-terms-v{$acceptance->terms_snapshot['terms']['version']}.pdf";
        Storage::disk('local')->put($path, $bytes);
        $acceptance->forceFill(['pdf_path' => $path])->save();

        return $bytes;
    }

    /** Emails the agreement to the person who booked and to the vendor, and notes when and to whom. */
    public function sendAgreement(Booking $booking): void
    {
        $acceptance = $booking->acceptance;
        $pdf = $this->pdf($acceptance);
        $to = array_values(array_unique(array_filter([$acceptance->user?->email, $booking->storefront->email])));
        foreach ($to as $email) {
            try {
                Mail::to($email)->send(new BookingAgreement($booking, $acceptance, $pdf, $email === $booking->storefront->email));
            } catch (\Throwable $e) {
                Log::warning('Booking agreement email failed', ['booking' => $booking->id, 'error' => $e->getMessage()]);
            }
        }
        $acceptance->forceFill(['emailed_to' => $to, 'emailed_at' => now()])->save();
    }

    /**
     * What a client gets back if they cancel today, from the accepted terms'
     * tiers (the largest number of days that is still before the event).
     *
     * @return array{days_before: ?int, refund_percent: float, tier: ?array}
     */
    public function cancellationRefund(Booking $booking): array
    {
        $tiers = $booking->acceptance?->terms_snapshot['terms']['cancellation_by_client'] ?? [];
        $days = $booking->event_date ? (int) now()->startOfDay()->diffInDays($booking->event_date, false) : null;
        $tier = null;
        if ($days !== null) {
            foreach ($tiers as $t) {
                if ($days >= $t['days_before'] && (! $tier || $t['days_before'] > $tier['days_before'])) {
                    $tier = $t;
                }
            }
        }

        return ['days_before' => $days, 'refund_percent' => (float) ($tier['refund_percent'] ?? 0), 'tier' => $tier];
    }

    /** @return array{0: \App\Models\StorefrontTerms, 1: ?StorefrontService, 2: ?VenueSpace, 3: ?Event} */
    private function resolve(Storefront $storefront, array $data): array
    {
        if ($storefront->status !== Storefront::STATUS_PUBLISHED) {
            throw new HttpException(404, 'This storefront isn’t taking bookings.');
        }
        $terms = $storefront->currentTerms()->first();
        if (! $terms || $terms->id !== (int) $data['terms_id']) {
            throw new HttpException(409, 'These terms have changed since you opened them. Read the current terms again before accepting.');
        }
        $service = ! empty($data['service_id']) ? $storefront->services()->whereKey($data['service_id'])->first() : null;
        $space = ! empty($data['space_id']) ? $storefront->spaces()->whereKey($data['space_id'])->first() : null;
        $event = ! empty($data['event_id']) ? Event::find($data['event_id']) : null;
        if ((! empty($data['service_id']) && ! $service) || (! empty($data['space_id']) && ! $space) || (! empty($data['event_id']) && ! $event)) {
            throw new HttpException(422, 'Choose a service, space and event from this booking.');
        }

        return [$terms, $service, $space, $event];
    }

    private function price(?float $agreed, ?StorefrontService $service, ?array $package, ?VenueSpace $space): float
    {
        if ($agreed) {
            return round($agreed, 2);
        }
        if ($space) {
            return (float) $space->fee + collect($space->mandatory_extras ?? [])->sum('price');
        }

        return (float) ($package['price'] ?? $service?->price ?? 0);
    }

    /** The wedding's address-book entry for this storefront: linked if there is one (or one with the same name or phone), else new. */
    private function vendor(Storefront $storefront): Vendor
    {
        $vendor = Vendor::where('storefront_id', $storefront->id)->first()
            ?? Vendor::whereNull('storefront_id')->get()->first(fn (Vendor $v) => Vendor::matchKey($v->name) === Vendor::matchKey($storefront->displayName())
                || ($storefront->phone && Vendor::phoneKey($v->phone) === Vendor::phoneKey($storefront->phone)))
            ?? new Vendor(['name' => $storefront->displayName()]);

        $vendor->fill(array_filter([
            'phone' => $vendor->phone ?: $storefront->phone,
            'email' => $vendor->email ?: $storefront->email,
            'kra_pin' => $vendor->kra_pin ?: $storefront->kra_pin,
        ]));
        $known = $vendor->payment_methods ?? [];
        foreach ($storefront->payment_methods ?? [] as $method) {
            $m = array_filter(['method' => $method['method'], 'number' => $method['number'], 'account' => $method['account'] ?? null, 'bank' => $method['bank'] ?? null]);
            if (! collect($known)->contains(fn ($k) => ($k['method'] ?? null) === $m['method'] && ($k['number'] ?? null) === $m['number'])) {
                $known[] = $m;
            }
        }
        $vendor->payment_methods = $known;
        $vendor->storefront_id = $storefront->id;
        $vendor->save();

        return $vendor;
    }

    /**
     * To-dos the terms and house rules call for, as contract deadlines so they
     * follow the wedding date.
     *
     * @return list<array{label: string, due_rule: string, offset_days: ?int, date: ?string}>
     */
    private function deadlines(Storefront $storefront, array $terms, string $name, string $deliveryDate, ?string $eventDate): array
    {
        $out = [];
        $add = function (string $label, string $rule, ?int $days = null, ?string $date = null) use (&$out) {
            $out[] = ['label' => $label, 'due_rule' => $rule, 'offset_days' => $days, 'date' => $date];
        };

        $count = $terms['guest_count'] ?? [];
        if (! empty($count['minimum']) || ! empty($count['tolerance_percent'])) {
            $add(sprintf('Give %s your final guest numbers%s', $name, ! empty($count['minimum']) ? " (minimum {$count['minimum']})" : ''), 'before_event', 14);
        }
        $rules = $storefront->is_venue ? ($terms['house_rules'] ?? []) : [];
        if (! empty($rules['caterer_insurance'])) {
            $add("Send {$name} your caterer’s insurance certificate", 'before_event', 14);
        }
        if (($rules['setup_from'] ?? null) === 'day_before') {
            $add("Agree set-up times with {$name} (set-up can start the day before, not earlier)", 'before_event', 7);
        } elseif (($rules['setup_from'] ?? null) === 'same_day') {
            $add("Agree set-up times with {$name} (set-up only on the day)", 'before_event', 7);
        }
        if (! empty($rules['no_plastic_walkways'])) {
            $add("Tell your décor vendor: {$name} doesn’t allow plastic walkways", 'before_event', 30);
        }
        if (! empty($rules['breakdown_by'])) {
            $add(sprintf('Clear %s by %s%s%s', $name, $rules['breakdown_by'], ! empty($rules['breakdown_next_day']) ? ' the next day' : '',
                ! empty($rules['breakdown_penalty']) ? ' (late breakdown costs KES '.number_format($rules['breakdown_penalty']).')' : ''),
                ! empty($rules['breakdown_next_day']) ? 'after_event' : 'on_the_day', ! empty($rules['breakdown_next_day']) ? 1 : null);
        }
        if ($eventDate && $deliveryDate > $eventDate) {
            $add("Check {$name} has delivered (agreed for ".date('j M Y', strtotime($deliveryDate)).')', 'fixed_date', null, $deliveryDate);
        }

        return $out;
    }

    private function snapshot(Storefront $s, $terms, ?StorefrontService $service, ?array $package, ?VenueSpace $space, ?Event $event, Booking $booking, User $user): array
    {
        $wedding = CurrentWedding::get();

        return [
            'storefront' => [
                'id' => $s->id, 'name' => $s->displayName(), 'legal_name' => $s->legal_name, 'business_type' => $s->business_type,
                'kra_pin' => $s->kra_pin, 'brs_number' => $s->brs_number, 'phone' => $s->phone, 'email' => $s->email,
                'location' => trim(implode(', ', array_filter([$s->town, $s->county]))), 'complaints_channel' => $s->complaints_channel,
                'payment_methods' => $s->payment_methods ?? [],
            ],
            'service' => $service ? $this->present->service($service) : null,
            'package' => $package,
            'space' => $space?->only('id', 'name', 'setting', 'capacity', 'fee', 'mandatory_extras', 'optional_extras'),
            'terms' => $this->present->terms($terms),
            'booking' => [
                'id' => $booking->id, 'event' => $event?->name, 'event_date' => $booking->event_date?->toDateString(),
                'start_time' => $booking->start_time, 'end_time' => $booking->end_time, 'guests' => $booking->guests,
                'price' => $booking->price, 'delivery_date' => $booking->delivery_date->toDateString(), 'notes' => $booking->notes,
            ],
            'client' => ['wedding' => $wedding?->name, 'name' => $user->name, 'email' => $user->email],
            'accepted_at' => now()->toIso8601String(),
        ];
    }
}
