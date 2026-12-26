<?php

namespace App\Http\Middleware;

use Okjt\Kit\Http\Middleware\ResolveWorkspace;

/**
 * Picks the wedding an API request works on from the X-Wedding header (the
 * wedding's slug, as in /w/{slug}) and makes it current, so every
 * wedding-owned query is scoped to it. Plain links that can't carry a header
 * (calendar files, downloads) pass it as ?wedding= instead.
 *
 * An unpublished wedding answers only its own signed-in people. Routes about
 * the person rather than a wedding are listed in config/okjt.php
 * (workspace.open_routes); every other route is refused without a wedding
 * rather than run unscoped. The OKJT kit's ResolveWorkspace.
 */
class ResolveWedding extends ResolveWorkspace {}
