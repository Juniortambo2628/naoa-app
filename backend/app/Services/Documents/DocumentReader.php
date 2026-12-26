<?php

namespace App\Services\Documents;

/**
 * Reads the fields of a bill from a file (PDF or photo). Implementations
 * return the shape in ClaudeDocumentReader::SCHEMA and throw
 * DocumentReadException with a message a person can act on when they can't.
 */
interface DocumentReader
{
    /** @return array<string, mixed> */
    public function read(string $mime, string $contents): array;

    /** A short name stored with each extraction, so results can be compared later. */
    public function name(): string;
}
