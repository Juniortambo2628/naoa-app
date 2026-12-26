<?php

namespace App\Services\Storefronts;

use App\Models\Storefront;
use App\Models\StorefrontVerification;

/**
 * What a storefront still needs before it can go live, step by step. These
 * are the fields the plan requires on every storefront (§4.6, research M2,
 * M3, L2): who the business is and how to reach it, exactly what is sold and
 * for how much, the payment schedule and what is refundable, cancellation and
 * postponement for both sides, late delivery, guest-count and overtime rules,
 * a complaints channel, a minimum of photos and, for venues, spaces with
 * capacities and the house rules.
 */
class StorefrontChecklist
{
    public const PIN_PATTERN = '/^[AP]\d{9}[A-Z]$/';

    /** @return array<string, list<array{field: string, message: string}>> missing items by step (steps with none are left out) */
    public function missing(Storefront $storefront): array
    {
        $storefront->loadMissing('services', 'currentTerms', 'photos', 'spaces', 'verifications');
        $missing = [];
        $need = function (string $step, string $field, string $message) use (&$missing) {
            $missing[$step][] = ['field' => $field, 'message' => $message];
        };
        $blank = fn ($v) => $v === null || (is_string($v) && trim($v) === '') || $v === [];

        // Business details
        foreach (['legal_name' => 'Legal name', 'business_type' => 'Business type', 'phone' => 'Phone number', 'email' => 'Email', 'county' => 'County', 'description' => 'A short description'] as $field => $label) {
            if ($blank($storefront->{$field})) {
                $need('business', $field, "{$label} is required.");
            }
        }
        if ($blank($storefront->kra_pin)) {
            $need('business', 'kra_pin', 'KRA PIN is required.');
        } elseif (! preg_match(self::PIN_PATTERN, $storefront->kra_pin)) {
            $need('business', 'kra_pin', 'A KRA PIN is A or P, nine digits and a letter (e.g. P051234567X).');
        }
        if (in_array($storefront->business_type, ['company', 'partnership'], true) && $blank($storefront->brs_number)) {
            $need('business', 'brs_number', 'Registration number (BRS) is required for a company or partnership.');
        }

        // Verification
        $latest = $storefront->verifications->unique('check')->keyBy('check');
        if (($latest['kra_pin_format']->status ?? null) !== StorefrontVerification::PASSED || ($latest['kra_pin_format']->value ?? null) !== $storefront->kra_pin) {
            $need('verification', 'kra_pin_format', 'Check your KRA PIN.');
        }
        if (($latest['kra_pin_lookup']->status ?? null) === StorefrontVerification::FAILED && ($latest['kra_pin_lookup']->value ?? null) === $storefront->kra_pin) {
            $need('verification', 'kra_pin_lookup', 'KRA holds a different name for this PIN. Use your legal name exactly as KRA has it.');
        }
        if ($storefront->business_type === 'company' && ! in_array($latest['brs_cr12']->status ?? null, [StorefrontVerification::PENDING, StorefrontVerification::PASSED], true)) {
            $need('verification', 'brs_cr12', 'Upload your company’s CR12 (from BRS, less than a year old).');
        }

        // Services and prices
        if ($storefront->services->isEmpty()) {
            $need('services', 'services', 'Add at least one service.');
        }
        foreach ($storefront->services as $i => $service) {
            $n = $i + 1;
            if ($blank($service->name) || ! array_key_exists($service->category, Storefront::CATEGORIES)) {
                $need('services', "services.{$i}.name", "Service {$n}: a name and category are required.");
            }
            if (count(array_filter($service->inclusions ?? [], fn ($x) => ! $blank($x))) === 0) {
                $need('services', "services.{$i}.inclusions", "Service {$n}: list exactly what is included.");
            }
            if (! $service->price || $service->price <= 0) {
                $need('services', "services.{$i}.price", "Service {$n}: a total price or a starting price is required.");
            }
        }

        // Terms
        $terms = $storefront->currentTerms;
        $stages = collect($terms?->payment_stages ?? []);
        $fee = $stages->where('refundable', false);
        if ($fee->isEmpty()) {
            $need('terms', 'payment_stages', 'Add your payment schedule.');
        } elseif (abs($fee->sum(fn ($s) => (float) ($s['percent'] ?? 0)) - 100) > 0.5) {
            $need('terms', 'payment_stages', 'The payment stages must add up to 100% of the price (refundable deposits are separate).');
        }
        if ($blank($terms?->refund_note)) {
            $need('terms', 'refund_note', 'Say which amounts are refundable and which are not.');
        }
        if (count($terms?->cancellation_by_client ?? []) === 0) {
            $need('terms', 'cancellation_by_client', 'Add what a client gets back if they cancel (at least one tier).');
        }
        foreach (['cancellation_by_vendor' => 'What you do if you have to cancel', 'postponement' => 'Your postponement terms', 'delivery_time' => 'When you deliver', 'late_delivery' => 'What happens if you deliver late'] as $field => $label) {
            if ($blank($terms?->{$field})) {
                $need('terms', $field, "{$label} is required.");
            }
        }
        if ($blank($terms?->guest_count['minimum'] ?? null) && $blank($terms?->guest_count['note'] ?? null)) {
            $need('terms', 'guest_count', 'Add your guest-count rule (a minimum, a tolerance, or “does not depend on guest numbers”).');
        }
        if ($blank($terms?->overtime['rate_per_hour'] ?? null) && $blank($terms?->overtime['note'] ?? null)) {
            $need('terms', 'overtime', 'Add your overtime rule (a rate per hour, or how extra time is handled).');
        }
        if ($blank($storefront->complaints_channel)) {
            $need('terms', 'complaints_channel', 'Say how clients can raise a complaint and how fast you reply.');
        }

        // Payment methods
        if (count(array_filter($storefront->payment_methods ?? [], fn ($m) => ! $blank($m['number'] ?? null))) === 0) {
            $need('payments', 'payment_methods', 'Add at least one way to pay you (paybill, till, M-Pesa number or bank account).');
        }

        // Portfolio
        if ($storefront->photos->count() < Storefront::MIN_PHOTOS) {
            $need('portfolio', 'photos', sprintf('Add at least %d photos of your work (%d so far).', Storefront::MIN_PHOTOS, $storefront->photos->count()));
        }

        // Venue
        if ($storefront->is_venue) {
            if ($storefront->spaces->isEmpty()) {
                $need('venue', 'spaces', 'Add at least one space.');
            }
            foreach ($storefront->spaces as $i => $space) {
                if ($space->maxCapacity() === 0) {
                    $need('venue', "spaces.{$i}.capacity", "{$space->name}: how many guests it holds in at least one layout.");
                }
                if ($space->fee === null) {
                    $need('venue', "spaces.{$i}.fee", "{$space->name}: the fee for the space.");
                }
            }
            $rules = $terms?->house_rules ?? [];
            if ($blank($rules['hire_from'] ?? null) || $blank($rules['hire_until'] ?? null)) {
                $need('venue', 'house_rules.hire', 'The hours the venue can be used.');
            }
            if ($blank($rules['music_off_by'] ?? null) && empty($rules['no_music_cutoff'])) {
                $need('venue', 'house_rules.music_off_by', 'When music must stop (or that there is no cut-off).');
            }
        }

        return $missing;
    }

    public function complete(Storefront $storefront): bool
    {
        return $this->missing($storefront) === [];
    }
}
