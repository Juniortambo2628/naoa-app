<?php

namespace Tests\Fakes;

use App\Services\Documents\DocumentReader;
use App\Services\Documents\DocumentReadException;
use App\Services\Documents\FieldNormaliser;

/** Returns canned fields keyed by a marker written into the fake file, so tests don't call the API. */
class FakeDocumentReader implements DocumentReader
{
    public int $calls = 0;

    public function __construct(public array $results) {}

    public function read(string $mime, string $contents): array
    {
        $this->calls++;
        foreach ($this->results as $marker => $fields) {
            if (str_contains($contents, "% {$marker}\n")) {
                return FieldNormaliser::normalise($fields);
            }
        }
        throw new DocumentReadException('Nothing could be read from this document.');
    }

    public function name(): string
    {
        return 'fake';
    }
}
