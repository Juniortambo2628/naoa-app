<?php

namespace App\Services\Payments;

use App\Services\Documents\DocumentReadException;

/** Used when no API key is configured: screenshots can't be read, text still can. */
class UnavailableMessageTranscriber implements MessageTranscriber
{
    public function transcribe(string $mime, string $contents): array
    {
        throw new DocumentReadException('Reading screenshots isn’t set up. Copy the message text and paste it instead.');
    }
}
