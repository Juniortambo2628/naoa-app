<?php

namespace App\Traits;

use Okjt\Kit\Notifications\NotifiesWorkspace;

/**
 * notifyAdmin(): a notification on the current wedding's dashboard (addressed
 * to its first owner; everyone on the wedding sees it). The OKJT kit's
 * NotifiesWorkspace.
 */
trait AdminNotifiable
{
    use NotifiesWorkspace;
}
