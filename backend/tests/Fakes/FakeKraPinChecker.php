<?php

namespace Tests\Fakes;

use App\Services\Storefronts\KraPinChecker;

/** KRA's PIN checker for tests: PINs mapped to the taxpayer name KRA would return. */
class FakeKraPinChecker implements KraPinChecker
{
    /** @param  array<string, string>  $names */
    public function __construct(private array $names = []) {}

    public function lookup(string $pin): ?array
    {
        return array_key_exists($pin, $this->names) ? ['found' => true, 'name' => $this->names[$pin]] : ['found' => false, 'name' => null];
    }
}
