<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Payment Level 1 is gated (plan §4.5): while the OKJT kit's `mpesa` switch is off, its endpoints don't exist. */
class StkPushEnabled
{
    public function handle(Request $request, Closure $next): Response
    {
        abort_unless(\Okjt\Kit\Switches\Switches::on('mpesa'), 404);

        return $next($request);
    }
}
