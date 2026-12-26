<?php

namespace App\Models;

use Okjt\Kit\Console\AuditLog;

/** One action a Naoa admin took in the console: the OKJT kit's audit log. Append-only. */
class ConsoleAuditLog extends AuditLog
{
    /** Record $action on Naoa's own site (e.g. a picture changed). */
    public static function recordSite(string $action, string $label, array $details = []): static
    {
        return static::recordAbout($action, 'site', $label, $details);
    }
}
