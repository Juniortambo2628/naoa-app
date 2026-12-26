<?php

namespace App\Services\Payments;

/**
 * Copies payment messages out of a screenshot or a scanned slip, so the same
 * MessageParser reads them. Throws DocumentReadException with a message a
 * person can act on when it can't.
 */
interface MessageTranscriber
{
    /** @return list<string> one entry per payment message or slip */
    public function transcribe(string $mime, string $contents): array;
}
