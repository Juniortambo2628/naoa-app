<?php

namespace App\Services\Storefronts;

/** No PIN checker configured (no GavaConnect credentials yet): only the format is checked. */
class UnavailableKraPinChecker implements KraPinChecker
{
    public function lookup(string $pin): ?array
    {
        return null;
    }
}
