<?php

namespace App\Http\Middleware;

use Okjt\Kit\Http\Middleware\EnforceRole as KitEnforceRole;

/**
 * Role checks for the admin API, in the current wedding (see ResolveWedding):
 * you must be one of its people, and your role there decides what you may do.
 *
 *   ->middleware(EnforceRole::class)          viewers may only read
 *   ->middleware(EnforceRole::class.':owner') owners only
 *
 * Writes a viewer may still make are in config/okjt.php (roles.viewer_writes).
 * The OKJT kit's EnforceRole.
 */
class EnforceRole extends KitEnforceRole {}
