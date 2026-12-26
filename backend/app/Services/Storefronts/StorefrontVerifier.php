<?php

namespace App\Services\Storefronts;

use App\Models\Storefront;
use App\Models\StorefrontVerification;
use App\Models\Vendor;

/**
 * Runs the checks a storefront's badges describe. The PIN's format is always
 * checked; KRA's PIN checker runs when one is configured and its taxpayer
 * name is compared with the legal name. Every result is stored with its date.
 */
class StorefrontVerifier
{
    public function __construct(private KraPinChecker $kra) {}

    /** @return list<StorefrontVerification> the checks just run */
    public function checkPin(Storefront $storefront): array
    {
        $pin = strtoupper(trim((string) $storefront->kra_pin));
        $results = [];

        $problem = match (true) {
            ! preg_match(StorefrontChecklist::PIN_PATTERN, $pin) => 'This isn’t the shape of a KRA PIN (A or P, nine digits, a letter).',
            $storefront->business_type === 'sole_trader' && $pin[0] !== 'A' => 'A sole trader’s PIN starts with A (a personal PIN). P is for companies and partnerships.',
            in_array($storefront->business_type, ['company', 'partnership'], true) && $pin[0] !== 'P' => 'A company’s or partnership’s PIN starts with P. A starts a personal PIN.',
            default => null,
        };
        $results[] = $this->record($storefront, 'kra_pin_format', $problem ? StorefrontVerification::FAILED : StorefrontVerification::PASSED, $pin, $problem);
        if ($problem) {
            return $results;
        }

        $found = $this->kra->lookup($pin);
        if ($found === null) {
            $results[] = $this->record($storefront, 'kra_pin_lookup', StorefrontVerification::UNAVAILABLE, $pin, 'KRA’s PIN checker isn’t connected yet; only the format was checked.', false);
        } elseif (! $found['found']) {
            $results[] = $this->record($storefront, 'kra_pin_lookup', StorefrontVerification::FAILED, $pin, 'KRA has no taxpayer with this PIN.');
        } else {
            $same = $this->sameName((string) $found['name'], (string) $storefront->legal_name);
            $results[] = $this->record($storefront, 'kra_pin_lookup', $same ? StorefrontVerification::PASSED : StorefrontVerification::FAILED, $pin,
                $same ? $found['name'] : "KRA holds “{$found['name']}” for this PIN.");
        }

        return $results;
    }

    private function sameName(string $a, string $b): bool
    {
        $a = Vendor::matchKey($a);
        $b = Vendor::matchKey($b);

        return $a !== '' && ($a === $b || str_contains($a, $b) || str_contains($b, $a));
    }

    private function record(Storefront $storefront, string $check, string $status, string $value, ?string $detail, bool $checked = true): StorefrontVerification
    {
        return $storefront->verifications()->create([
            'check' => $check, 'status' => $status, 'value' => $value, 'detail' => $detail,
            'checked_at' => $checked ? now() : null,
        ]);
    }
}
