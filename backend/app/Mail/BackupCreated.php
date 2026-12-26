<?php

namespace App\Mail;

use Okjt\Kit\Backups\BackupCreated as KitBackupCreated;

/** Off-site copy of a scheduled backup: the OKJT kit's email, in Naoa's email layout. */
class BackupCreated extends KitBackupCreated
{
    protected string $template = 'emails.backup-created';
}
