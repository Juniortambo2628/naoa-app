<?php

namespace App\Services\Storefronts;

/**
 * Looks up a KRA PIN and returns the taxpayer name KRA holds for it
 * (GavaConnect's PIN checker). Returns null when no checker is configured,
 * in which case only the PIN's format is checked.
 */
interface KraPinChecker
{
    /** @return array{found: bool, name: ?string}|null null when the check can't be run */
    public function lookup(string $pin): ?array;
}
