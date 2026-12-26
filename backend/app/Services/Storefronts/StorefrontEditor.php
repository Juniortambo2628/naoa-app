<?php

namespace App\Services\Storefronts;

use App\Models\Storefront;
use App\Models\StorefrontTerms;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;

/**
 * Saves one onboarding step at a time (the stepper auto-saves). Terms that a
 * couple has already accepted are never edited: the change becomes the next
 * version, and later bookings accept that one.
 */
class StorefrontEditor
{
    public function business(Storefront $s, array $data): void
    {
        $data['kra_pin'] = isset($data['kra_pin']) ? strtoupper(preg_replace('/\s+/', '', $data['kra_pin'])) : $s->kra_pin;
        $s->fill(Arr::only($data, ['legal_name', 'trading_name', 'business_type', 'kra_pin', 'brs_number', 'phone', 'email', 'website', 'county', 'town', 'description', 'is_venue']));
        if ($s->isDirty('trading_name', 'legal_name') && $s->status === Storefront::STATUS_DRAFT) {
            $s->slug = Storefront::uniqueSlug($s->displayName(), $s->id);
        }
        $s->save();
    }

    /** @param  list<array<string, mixed>>  $services */
    public function services(Storefront $s, array $services): void
    {
        DB::transaction(function () use ($s, $services) {
            $keep = [];
            foreach (array_values($services) as $i => $row) {
                $fields = Arr::only($row, ['category', 'name', 'description', 'inclusions', 'price_type', 'price', 'price_includes_tax', 'packages', 'extras']) + ['order' => $i];
                $fields['inclusions'] = array_values(array_filter(array_map('trim', $fields['inclusions'] ?? []), 'strlen'));
                $existing = isset($row['id']) ? $s->services()->whereKey($row['id'])->first() : null;
                $existing ? $existing->update($fields) : $existing = $s->services()->create($fields);
                $keep[] = $existing->id;
            }
            $s->services()->whereNotIn('id', $keep)->delete();
        });
    }

    public function terms(Storefront $s, array $data): StorefrontTerms
    {
        $fields = Arr::only($data, ['payment_stages', 'refundable_deposit', 'refund_note', 'cancellation_by_client', 'cancellation_by_vendor',
            'postponement', 'late_delivery', 'delivery_time', 'guest_count', 'overtime', 'house_rules']);
        if (array_key_exists('payment_stages', $fields)) {
            $fields['payment_stages'] = array_values(array_map(fn ($st) => [
                'label' => trim((string) ($st['label'] ?? '')),
                'percent' => (float) ($st['percent'] ?? 0),
                'due_rule' => $st['due_rule'] ?? 'on_signing',
                'offset_days' => isset($st['offset_days']) && $st['offset_days'] !== '' ? (int) $st['offset_days'] : null,
                'refundable' => (bool) ($st['refundable'] ?? false),
            ], $fields['payment_stages'] ?? []));
        }
        if (array_key_exists('cancellation_by_client', $fields)) {
            $tiers = array_map(fn ($t) => ['days_before' => (int) ($t['days_before'] ?? 0), 'refund_percent' => (float) ($t['refund_percent'] ?? 0)], $fields['cancellation_by_client'] ?? []);
            usort($tiers, fn ($a, $b) => $b['days_before'] <=> $a['days_before']);
            $fields['cancellation_by_client'] = $tiers;
        }
        if (array_key_exists('complaints_channel', $data)) {
            $s->update(['complaints_channel' => $data['complaints_channel']]);
        }

        $current = $s->currentTerms()->first();
        if ($current && ! $current->acceptances()->exists()) {
            $current->update($fields);

            return $current;
        }

        // Accepted (or none yet): the change is a new version, starting from the last one.
        $base = $current ? Arr::only($current->toArray(), (new StorefrontTerms)->getFillable()) : [];

        return $s->terms()->create(array_merge($base, $fields, ['version' => ($current->version ?? 0) + 1]));
    }

    /** House rules are part of the terms; spaces and room types are saved as whole lists. */
    public function venue(Storefront $s, array $data): void
    {
        DB::transaction(function () use ($s, $data) {
            if (array_key_exists('house_rules', $data)) {
                $this->terms($s, ['house_rules' => $data['house_rules']]);
            }
            foreach (['spaces' => ['name', 'setting', 'area_sqm', 'capacity', 'fee', 'mandatory_extras', 'optional_extras', 'embed_url'],
                'room_types' => ['name', 'count', 'rates']] as $key => $columns) {
                if (! array_key_exists($key, $data)) {
                    continue;
                }
                $relation = $key === 'spaces' ? $s->spaces() : $s->roomTypes();
                $keep = [];
                foreach (array_values($data[$key] ?? []) as $i => $row) {
                    $fields = Arr::only($row, $columns) + ['order' => $i];
                    $existing = isset($row['id']) ? (clone $relation)->whereKey($row['id'])->first() : null;
                    $existing ? $existing->update($fields) : $existing = (clone $relation)->create($fields);
                    $keep[] = $existing->id;
                }
                (clone $relation)->whereNotIn('id', $keep)->delete();
            }
        });
    }
}
