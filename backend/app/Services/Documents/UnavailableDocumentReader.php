<?php

namespace App\Services\Documents;

/** Used when no reading service is configured: every document goes straight to manual entry. */
class UnavailableDocumentReader implements DocumentReader
{
    public function read(string $mime, string $contents): array
    {
        throw new DocumentReadException('Automatic reading isn’t switched on yet. Enter the details by hand.');
    }

    public function name(): string
    {
        return 'none';
    }
}
