<?php

namespace App\Tenancy;

use Okjt\Kit\Workspace\CurrentWorkspace;

/**
 * The wedding the current request (or job, or command) works on. Set by
 * ResolveWedding from the X-Wedding header; every wedding-owned model is
 * scoped to it (see BelongsToWedding). The OKJT kit's CurrentWorkspace, with
 * Naoa's settings in config/okjt.php.
 */
class CurrentWedding extends CurrentWorkspace {}
