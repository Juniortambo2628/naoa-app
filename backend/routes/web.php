<?php

use App\Http\Controllers\Api\PasskeyController;
use App\Http\Controllers\Api\SocialAuthController;
use Illuminate\Support\Facades\Route;
use Okjt\Kit\Site\PageTags;

/*
|--------------------------------------------------------------------------
| Passkeys (WebAuthn)
|--------------------------------------------------------------------------
| Challenges need a session to park options between the two halves of each
| ceremony; a successful login still hands back a Sanctum Bearer token like
| the password flow. The SPA is same-origin, so the session cookie flows.
|
| Google sign-in rides the same session: Socialite parks the OAuth state
| between /auth/google and its callback, and neither request can carry an
| X-Wedding header (Google's redirect certainly never sends one).
*/
Route::prefix('api')->middleware(['web', 'throttle:6,1,passkeys'])->group(function () {
    Route::get('/passkeys/login/options', [PasskeyController::class, 'loginOptions']);
    Route::post('/passkeys/login', [PasskeyController::class, 'login']);

    Route::get('/passkeys/options', [PasskeyController::class, 'registerOptions'])->middleware('auth:sanctum');
    Route::get('/passkeys', [PasskeyController::class, 'index'])->middleware('auth:sanctum');
    Route::post('/passkeys', [PasskeyController::class, 'register'])->middleware('auth:sanctum');
    Route::delete('/passkeys/{id}', [PasskeyController::class, 'destroy'])->middleware('auth:sanctum');
});

Route::prefix('api')->middleware(['web', 'throttle:20,1,google'])->group(function () {
    Route::get('/auth/google', [SocialAuthController::class, 'redirect']);
    Route::get('/auth/google/callback', [SocialAuthController::class, 'callback']);
});

// Every page search engines may show, from the app's own list (frontend/src/seo.js).
Route::get('/sitemap.xml', [PageTags::class, 'sitemap']);

Route::get('/{any?}', function () {
    // Until launch, every page shows the holding page (the API keeps working).
    if (config('naoa.holding_page')) {
        return response()->view('holding');
    }

    $path = public_path('index.html');
    if (file_exists($path)) {
        // With the page's own title and link preview in it: WhatsApp and the others don't run the app.
        return PageTags::apply(file_get_contents($path), request()->path());
    }

    return view('welcome');
})->where('any', '^(?!api|login|calendar|assets|uploads).*$');

// Named login route for API authentication failures
// (a person who opens /login in a browser goes to the sign-in page)
Route::get('/login', function (\Illuminate\Http\Request $request) {
    if (str_contains($request->header('Accept', ''), 'text/html')) {
        return redirect('/sign-in');
    }

    return response()->json(['message' => 'Unauthenticated.'], 401);
})->name('login');

// Public Calendar Selection Page
Route::get('/calendar', [\App\Http\Controllers\Api\CalendarController::class, 'viewCalendarOptions'])->name('calendar.options');
