<?php

namespace App\Http\Middleware;

use Okjt\Kit\Http\Middleware\EnsureSuperadmin as KitEnsureSuperadmin;

/**
 * Platform-level tools (e.g. whole-database backups) that only Naoa's own
 * staff may use. Weddings' owners never see each other's data through them.
 * The OKJT kit's EnsureSuperadmin.
 */
class EnsureSuperadmin extends KitEnsureSuperadmin {}
