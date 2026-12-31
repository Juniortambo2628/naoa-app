<?php

use App\Http\Controllers\Api\AnalyticsController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BackupController;
use App\Http\Controllers\Api\BillingController;
use App\Http\Controllers\Api\BookingController;
use App\Http\Controllers\Api\BudgetController;
use App\Http\Controllers\Api\CalendarController;
use App\Http\Controllers\Api\CheckInController;
use App\Http\Controllers\Api\ClientErrorController;
use App\Http\Controllers\Api\CollaborationController;
use App\Http\Controllers\Api\ConsoleContributionController;
use App\Http\Controllers\Api\ConsoleController;
use App\Http\Controllers\Api\ConsoleStorefrontController;
use App\Http\Controllers\Api\ContributionController;
use App\Http\Controllers\Api\DocumentController;
use App\Http\Controllers\Api\EmailVerificationController;
use App\Http\Controllers\Api\EmergencyNumberController;
use App\Http\Controllers\Api\EventGuestController;
use App\Http\Controllers\Api\ExportController;
use App\Http\Controllers\Api\FlightController;
use App\Http\Controllers\Api\GalleryController;
use App\Http\Controllers\Api\GiftController;
use App\Http\Controllers\Api\GuestbookController;
use App\Http\Controllers\Api\GuestController;
use App\Http\Controllers\Api\GuestStayController;
use App\Http\Controllers\Api\GuestTravelController;
use App\Http\Controllers\Api\InvitationController;
use App\Http\Controllers\Api\MediaController;
use App\Http\Controllers\Api\MyStorefrontController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\PageContentController;
use App\Http\Controllers\Api\PaymentMessageController;
use App\Http\Controllers\Api\PlanCalendarController;
use App\Http\Controllers\Api\PlayedSongController;
use App\Http\Controllers\Api\PlaylistController;
use App\Http\Controllers\Api\PolaroidImageController;
use App\Http\Controllers\Api\PrivacyController;
use App\Http\Controllers\Api\RevisionController;
use App\Http\Controllers\Api\RunSheetController;
use App\Http\Controllers\Api\ScheduleController;
use App\Http\Controllers\Api\SearchController;
use App\Http\Controllers\Api\SettingController;
use App\Http\Controllers\Api\SitePhotosController;
use App\Http\Controllers\Api\SocialAuthController;
use App\Http\Controllers\Api\SongRequestController;
use App\Http\Controllers\Api\StkPushController;
use App\Http\Controllers\Api\StorefrontController;
use App\Http\Controllers\Api\SuggestionController;
use App\Http\Controllers\Api\TableController;
use App\Http\Controllers\Api\TaskController;
use App\Http\Controllers\Api\TeamController;
use App\Http\Controllers\Api\TestController;
use App\Http\Controllers\Api\TraditionPlanController;
use App\Http\Controllers\Api\TranslateController;
use App\Http\Controllers\Api\TwoFactorController;
use App\Http\Controllers\Api\UserController;
use App\Http\Controllers\Api\WeatherController;
use App\Http\Controllers\Api\WeddingController;
use App\Http\Controllers\Api\WeddingTeamController;
use App\Http\Middleware\EnforceRole;
use App\Http\Middleware\EnsureSuperadmin;
use App\Http\Middleware\StkPushEnabled;
use Illuminate\Support\Facades\Route;
use Okjt\Kit\Http\Controllers\ContactMessageController;
use Okjt\Kit\Http\Controllers\FaqController;
use Okjt\Kit\Http\Controllers\MpesaController;

/*
|--------------------------------------------------------------------------
| API Routes
|--------------------------------------------------------------------------
*/

// Naoa's plans (landing page) and Paystack's signed webhook
Route::get('/plans', [BillingController::class, 'plans']);
// Which pictures Naoa's own public pages show (set in the console)
Route::get('/site/photos', [SitePhotosController::class, 'index'])->middleware('throttle:600,1,public-read');
Route::post('/paystack/webhook', [BillingController::class, 'webhook']);
// Errors in a visitor's browser: a 7-day log with no names, emails or codes
Route::post('/client-errors', [ClientErrorController::class, 'store'])->middleware('throttle:30,1,client-errors');

// Payment Level 1 (gated, off by default): Safaricom's answer to an M-Pesa
// prompt, the OKJT kit's. Answered while the switch is off too, since a
// prompt sent before it was turned off may have moved money.
Route::post('/daraja/stk-callback/{token}', [MpesaController::class, 'callback'])->middleware('throttle:120,1,daraja');

// The directory of vendors and venues, and each published storefront
Route::middleware('throttle:60,1,storefronts')->group(function () {
    Route::get('/storefronts', [StorefrontController::class, 'index']);
    Route::get('/storefronts/{slug}', [StorefrontController::class, 'show']);
});

// Community contributions to the traditions guide: anyone reads them, anyone
// signed in to Naoa adds, votes and flags (not tied to a wedding).
Route::middleware('throttle:60,1,contributions-read')->group(function () {
    Route::get('/traditions/{slug}/contributions', [ContributionController::class, 'index']);
    Route::get('/contributions/communities', [ContributionController::class, 'communities']);
});
Route::middleware(['auth:sanctum', 'throttle:60,1,contributions-write'])->group(function () {
    Route::post('/contributions', [ContributionController::class, 'store'])->middleware('throttle:10,60,contributions-new');
    Route::post('/contributions/{contribution}/vote', [ContributionController::class, 'vote']);
    Route::post('/contributions/{contribution}/flag', [ContributionController::class, 'flag']);
    Route::delete('/contributions/{contribution}', [ContributionController::class, 'destroy']);
});

// Public Authentication Routes (Throttled). Their own counter: unnamed
// throttles share one per visitor, so looking round a wedding's site would
// use up someone's sign-ins.
Route::middleware('throttle:15,1,sign-in')->group(function () {
    Route::post('/login', [AuthController::class, 'login']);
    Route::post('/verify-2fa', [AuthController::class, 'verify2fa']);
    Route::post('/collaborators/accept', [CollaborationController::class, 'accept']);
    Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:5,1,register');

    // Email verification (enforced before sign-in)
    Route::post('/email/verify', [EmailVerificationController::class, 'verify']);
    Route::post('/email/resend', [EmailVerificationController::class, 'resend']);

    // Google sign-in: the one-time code exchange (the browser-facing
    // redirect/callback live in routes/web.php — they need a session).
    Route::post('/auth/google', [SocialAuthController::class, 'login']);
});

// Public Guest Routes (for RSVP - Throttled). Their own counter: unnamed
// throttles share one per visitor, so browsing the site would use it up.
Route::middleware('throttle:30,1,guest-code')->group(function () {
    Route::group(['prefix' => 'guests'], function () {
        Route::get('/code/{code}', [GuestController::class, 'getByCode']);
        Route::post('/code/{code}/rsvp', [GuestController::class, 'submitRsvp']);
        Route::post('/code/{code}/reminder', [GuestController::class, 'remindMe'])->middleware('throttle:10,1,guest-reminder');
        Route::get('/code/{code}/events/{event}/invitation', [GuestController::class, 'eventInvitation']);
        Route::post('/code/{code}/location', [GuestController::class, 'updateLocation']);

        // Travel details
        Route::get('/code/{code}/travel', [GuestTravelController::class, 'show']);
        Route::post('/code/{code}/travel', [GuestTravelController::class, 'store']);
        Route::post('/code/{code}/travel/ticket', [GuestTravelController::class, 'uploadTicket']);
        Route::delete('/code/{code}/travel/ticket', [GuestTravelController::class, 'deleteTicket']);
    });
});

// Public Informational Routes. Everyone at a venue, or on one phone network,
// may share an address, so reading has room for a full house.
Route::middleware('throttle:600,1,public-read')->group(function () {
    // Public Schedule Routes
    Route::group(['prefix' => 'schedule'], function () {
        Route::get('/', [ScheduleController::class, 'getSchedule']);
        Route::get('/updates', [ScheduleController::class, 'getLiveUpdates']);
    });

    // Public Content Routes
    Route::group(['prefix' => 'content'], function () {
        Route::get('/', [PageContentController::class, 'index']);
        Route::get('/{key}', [PageContentController::class, 'show']);
    });

    // Public Settings (whitelisted subset for guest-facing pages)
    Route::get('/public/settings', [SettingController::class, 'publicIndex']);

    // Public FAQ Routes
    Route::get('/faqs', [FaqController::class, 'index']);

    // Public Guest Locations (for live map)
    Route::get('/guests/locations', [GuestController::class, 'getLocations']);

    // Public Emergency Numbers
    Route::get('/emergency-numbers', [EmergencyNumberController::class, 'index']);

    // Flight Lookup (throttled to protect API quota)
    Route::middleware('throttle:10,1,flights')->group(function () {
        Route::post('/flights/lookup', [FlightController::class, 'lookup']);
        Route::post('/flights/status', [FlightController::class, 'status']);
    });
});

// What guests look at together on the day
Route::middleware('throttle:600,1,public-read')->group(function () {
    Route::get('/gallery', [GalleryController::class, 'index']);
    Route::get('/gifts', [GiftController::class, 'index']);
    Route::get('/song-requests', [SongRequestController::class, 'index']);
    Route::get('/playlist', [PlaylistController::class, 'index']);
    Route::get('/played-songs', [PlayedSongController::class, 'index']);
    Route::get('/guestbook', [GuestbookController::class, 'index']);
});

// Songs to pick from while a guest types (our own list)
Route::get('/songs/search', [SongRequestController::class, 'suggest'])->middleware('throttle:120,1,songs');

// What guests send in
Route::middleware('throttle:60,1,public-write')->group(function () {
    Route::post('/gallery/guest-upload', [GalleryController::class, 'guestUpload']);
    // "Remove this photo of me / my child" (plan §4.10)
    Route::post('/gallery/{galleryItem}/removal-request', [GalleryController::class, 'requestRemoval'])->middleware('throttle:10,60,photo-removal');
    Route::post('/gifts/{gift}/claim', [GiftController::class, 'claim']);
    Route::post('/song-requests', [SongRequestController::class, 'store']);
    Route::post('/guestbook', [GuestbookController::class, 'store']);

    // A guest asks the couple to delete their personal data (plan §4.11)
    Route::post('/erasure-requests', [PrivacyController::class, 'request'])->middleware('throttle:5,60,erasure-request');

    // Public Enquiries
    Route::post('/enquiries', [ContactMessageController::class, 'store'])->middleware('throttle:5,5,enquiry');
});

// Full Schedule for Public Programme (Events + Items)
Route::get('/schedule/full', [ScheduleController::class, 'publicIndex']);

// Public Polaroid Images
Route::get('/polaroid-images', [PolaroidImageController::class, 'index']);

// Public Tables (for seating chart visualization)
Route::get('/tables/public', [TableController::class, 'publicIndex']);

// Public Weather
Route::get('/weather', [WeatherController::class, 'forecast']);

// Public Calendar Routes
Route::get('/calendar/ics', [CalendarController::class, 'downloadIcs'])->name('calendar.ics');

// Protected Routes (require authentication). Viewers are read-only;
// people and backups are for owners (see EnforceRole).
Route::middleware(['auth:sanctum', EnforceRole::class])->group(function () {
    // Auth
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/user', [AuthController::class, 'user']);

    // The dashboard's search: this wedding's records.
    Route::get('/search', SearchController::class)->middleware('throttle:120,1,search');

    // Guest Management (admin)
    Route::group(['prefix' => 'guests'], function () {
        Route::get('/', [GuestController::class, 'index']);
        Route::get('/statistics', [GuestController::class, 'statistics']);
        Route::get('/locations', [GuestController::class, 'getLocations']);
        Route::post('/import', [GuestController::class, 'import']);
        Route::post('/validate-import', [GuestController::class, 'validateImport']);
        Route::post('/import-confirm', [GuestController::class, 'importConfirm']);
        Route::post('/bulk-update', [GuestController::class, 'bulkUpdate']);
        Route::get('/duplicates', [GuestController::class, 'duplicates']);
        Route::post('/bulk-delete', [GuestController::class, 'bulkDestroy']);
        Route::post('/restore', [GuestController::class, 'restore']);
        Route::post('/merge', [GuestController::class, 'merge']);
        Route::post('/', [GuestController::class, 'store']);
        Route::put('/{guest}', [GuestController::class, 'update']);
        Route::delete('/{guest}', [GuestController::class, 'destroy']);
        Route::post('/{guest}/whatsapp-invite', [GuestController::class, 'markWhatsappSent']);
        Route::delete('/{guest}/whatsapp-invite', [GuestController::class, 'unmarkWhatsappSent']);
        Route::post('/{guest}/reset-rsvp', [GuestController::class, 'resetRsvp']);
        Route::post('/bulk-resend-confirmation', [GuestController::class, 'resendConfirmationBulk']);
    });

    // Weddings you can open (after signing in, before picking one), starting one
    Route::get('/weddings', [WeddingController::class, 'index']);
    Route::post('/weddings', [WeddingController::class, 'store'])->middleware('throttle:10,1,new-wedding');
    Route::get('/weddings/slug', [WeddingController::class, 'slug']);

    // A planner's team: staff across its weddings
    Route::get('/team', [TeamController::class, 'index']);
    Route::post('/team', [TeamController::class, 'invite'])->middleware('throttle:20,1,team');
    Route::put('/team/{user}', [TeamController::class, 'update']);
    Route::delete('/team/{user}', [TeamController::class, 'destroy']);

    // A vendor's own storefront: onboarding steps (auto-saved), checks, photos, publishing
    Route::prefix('my-storefront')->middleware('throttle:120,1,my-storefront')->group(function () {
        Route::get('/', [MyStorefrontController::class, 'show']);
        Route::put('/step', [MyStorefrontController::class, 'step']);
        Route::put('/stk-shortcode', [StkPushController::class, 'vendorSetup'])->middleware(StkPushEnabled::class);
        Route::put('/{step}', [MyStorefrontController::class, 'saveStep']);
        Route::post('/check-pin', [MyStorefrontController::class, 'checkPin'])->middleware('throttle:10,1,check-pin');
        Route::post('/cr12', [MyStorefrontController::class, 'uploadCr12']);
        Route::post('/photos', [MyStorefrontController::class, 'addPhoto']);
        Route::delete('/photos/{photo}', [MyStorefrontController::class, 'removePhoto']);
        Route::post('/spaces/{space}/floor-plan', [MyStorefrontController::class, 'floorPlan']);
        Route::post('/publish', [MyStorefrontController::class, 'publish']);
        Route::post('/unpublish', [MyStorefrontController::class, 'unpublish']);
        Route::get('/bookings', [MyStorefrontController::class, 'bookings']);
        Route::get('/bookings/{booking}/agreement', [MyStorefrontController::class, 'agreement']);
        Route::post('/bookings/{booking}/respond', [MyStorefrontController::class, 'answer']);
    });

    // Your account's plan, usage and receipts; buying a plan
    Route::get('/billing', [BillingController::class, 'show']);
    Route::post('/billing/checkout', [BillingController::class, 'checkout'])->middleware('throttle:10,1,checkout');
    Route::get('/billing/verify', [BillingController::class, 'verify']);

    // The current wedding's own details; owners publish its site
    Route::get('/wedding', [WeddingController::class, 'current']);
    Route::patch('/wedding', [WeddingController::class, 'update'])->middleware(EnforceRole::class.':owner');

    // Naoa staff's console: accounts, weddings, plans, payments, audit log
    Route::prefix('console')->middleware(EnsureSuperadmin::class)->group(function () {
        Route::get('/overview', [ConsoleController::class, 'overview']);
        Route::get('/storefronts', [ConsoleStorefrontController::class, 'index']);
        Route::get('/storefronts/{storefront}/cr12', [ConsoleStorefrontController::class, 'cr12']);
        Route::post('/storefronts/{storefront}/review', [ConsoleStorefrontController::class, 'review']);
        Route::post('/storefronts/{storefront}/suspend', [ConsoleStorefrontController::class, 'suspend']);
        Route::post('/storefronts/{storefront}/stk-status', [StkPushController::class, 'consoleSetStatus'])->middleware(StkPushEnabled::class);
        Route::get('/accounts', [ConsoleController::class, 'accounts']);
        Route::get('/accounts/{account}', [ConsoleController::class, 'account']);
        Route::patch('/accounts/{account}/plan', [ConsoleController::class, 'setPlan']);
        Route::get('/weddings', [ConsoleController::class, 'workspaces']);
        Route::patch('/weddings/{wedding}/status', [ConsoleController::class, 'setStatus']);
        Route::delete('/weddings/{wedding}', [ConsoleController::class, 'destroyWorkspace']);
        Route::get('/payments', [ConsoleController::class, 'payments']);
        Route::get('/audit', [ConsoleController::class, 'audit']);
        Route::get('/contributions', [ConsoleContributionController::class, 'index']);
        Route::patch('/contributions/{contribution}', [ConsoleContributionController::class, 'update']);
        Route::get('/site/media', [SitePhotosController::class, 'media']);
        Route::post('/site/media', [SitePhotosController::class, 'upload']);
        Route::patch('/site/media/{media}', [SitePhotosController::class, 'updateMedia']);
        Route::delete('/site/media/{media}', [SitePhotosController::class, 'destroyMedia']);
        Route::put('/site/placements/{key}', [SitePhotosController::class, 'setPlacement']);
        Route::delete('/site/placements/{key}', [SitePhotosController::class, 'resetPlacement']);
    });

    // Backups: the whole database, so Naoa staff only
    Route::group(['prefix' => 'backups', 'middleware' => EnsureSuperadmin::class], function () {
        Route::get('/', [BackupController::class, 'index']);
        Route::post('/', [BackupController::class, 'store']);
        Route::get('/{name}/download', [BackupController::class, 'download']);
        Route::post('/{name}/restore', [BackupController::class, 'restore']);
        Route::post('/{name}/verify', [BackupController::class, 'verify']);
        Route::delete('/{name}', [BackupController::class, 'destroy']);
    });

    // Invitation Management (admin)
    Route::group(['prefix' => 'invitations'], function () {
        Route::post('/{guest}/send', [InvitationController::class, 'send']);
        Route::post('/send-bulk', [InvitationController::class, 'sendBulk']);
        Route::post('/{guest}/resend', [InvitationController::class, 'resend']);
    });

    // Schedule Management (admin)
    Route::group(['prefix' => 'schedule'], function () {
        Route::get('/events', [ScheduleController::class, 'index']);
        Route::post('/events', [ScheduleController::class, 'storeEvent']);
        Route::put('/events/{event}', [ScheduleController::class, 'updateEvent']);
        Route::delete('/events/{event}', [ScheduleController::class, 'destroyEvent']);
        Route::post('/events/{event}/items', [ScheduleController::class, 'storeScheduleItem']);
        Route::put('/items/{scheduleItem}', [ScheduleController::class, 'updateItem']);
        Route::delete('/items/{scheduleItem}', [ScheduleController::class, 'destroyItem']);
        Route::post('/updates', [ScheduleController::class, 'postUpdate']);
    });

    // Plan it with Naoa: a community's ceremonies as events (admin)
    Route::post('/traditions/{slug}/plan', [TraditionPlanController::class, 'store']);

    // Each event's guest list and invitation designs (admin)
    Route::group(['prefix' => 'events/{event}'], function () {
        Route::get('/guests', [EventGuestController::class, 'index']);
        Route::post('/guests', [EventGuestController::class, 'store']);
        Route::delete('/guests', [EventGuestController::class, 'destroy']);
        Route::patch('/guests/{guest}', [EventGuestController::class, 'update']);
        Route::get('/designs/{type}', [EventGuestController::class, 'showDesign']);
        Route::put('/designs/{type}', [EventGuestController::class, 'updateDesign']);
    });

    // Gift Management (admin)
    Route::group(['prefix' => 'gifts'], function () {
        Route::get('/statistics', [GiftController::class, 'statistics']);
        Route::get('/all', [GiftController::class, 'adminIndex']);
        Route::post('/', [GiftController::class, 'store']);
        Route::put('/{gift}', [GiftController::class, 'update']);
        Route::delete('/{gift}', [GiftController::class, 'destroy']);
        Route::delete('/claims/{claim}', [GiftController::class, 'removeClaim']);
    });

    // Table Management (admin)
    Route::group(['prefix' => 'tables'], function () {
        Route::get('/', [TableController::class, 'index']);
        Route::post('/', [TableController::class, 'store']);
        Route::put('/{table}', [TableController::class, 'update']);
        Route::delete('/{table}', [TableController::class, 'destroy']);
        Route::post('/{table}/assign', [TableController::class, 'assignGuest']);
        Route::post('/guests/{guest}/unassign', [TableController::class, 'unassignGuest']);
    });

    // Gallery Management (admin)
    Route::group(['prefix' => 'gallery'], function () {
        Route::post('/', [GalleryController::class, 'store']);
        Route::post('/reorder', [GalleryController::class, 'reorder']);
        Route::get('/removal-requests', [GalleryController::class, 'removalRequests']);
        Route::post('/removal-requests/{removal}/resolve', [GalleryController::class, 'resolveRemoval']);
        Route::put('/{galleryItem}', [GalleryController::class, 'update']);
        Route::delete('/{galleryItem}', [GalleryController::class, 'destroy']);
    });

    // CMS / Page Content (admin)
    Route::group(['prefix' => 'content'], function () {
        Route::post('/{key}', [PageContentController::class, 'update']);
    });

    // FAQ Management (admin)
    // Admin users management
    Route::get('/users', [UserController::class, 'index']);
    Route::apiResource('users', UserController::class)->except(['index', 'show'])
        ->middleware(EnforceRole::class.':owner');

    // Budget and to-dos (admin)
    Route::get('/budget', [BudgetController::class, 'index']);
    Route::put('/budget', [BudgetController::class, 'update']);
    Route::post('/budget/items', [BudgetController::class, 'storeItem']);
    Route::put('/budget/items/{budgetItem}', [BudgetController::class, 'updateItem']);
    Route::delete('/budget/items/{budgetItem}', [BudgetController::class, 'destroyItem']);
    Route::post('/budget/items/{budgetItem}/payments', [BudgetController::class, 'storePayment']);
    Route::delete('/budget/payments/{budgetPayment}', [BudgetController::class, 'destroyPayment']);
    Route::post('/budget/credits/{vendorCredit}/apply', [BudgetController::class, 'applyCredit']);
    Route::post('/budget/conflicts/{conflict}/dismiss', [BudgetController::class, 'dismissConflict']);

    // Wedding team, key persons, and the suggestions they raise (Phase 4)
    Route::get('/wedding-team', [WeddingTeamController::class, 'index']);
    Route::post('/wedding-team', [WeddingTeamController::class, 'store']);
    Route::put('/wedding-team/{role}', [WeddingTeamController::class, 'update']);
    Route::delete('/wedding-team/{role}', [WeddingTeamController::class, 'destroy']);
    Route::get('/run-sheet', [RunSheetController::class, 'index']);
    Route::post('/run-sheet/events/{event}/slots', [RunSheetController::class, 'store']);
    Route::put('/run-sheet/slots/{item}', [RunSheetController::class, 'update']);
    Route::delete('/run-sheet/slots/{item}', [RunSheetController::class, 'destroy']);
    Route::post('/run-sheet/conflicts/{conflict}/dismiss', [RunSheetController::class, 'dismiss']);
    Route::get('/plan-calendar', [PlanCalendarController::class, 'index']);
    // Bookings of storefronts: accept or decline the terms, the agreement PDF, cancelling
    Route::get('/bookings', [BookingController::class, 'index']);
    Route::post('/bookings/storefront/{slug}', [BookingController::class, 'store'])->middleware('throttle:20,1,book');
    Route::post('/bookings/storefront/{slug}/decline', [BookingController::class, 'decline']);
    Route::get('/bookings/{booking}/agreement', [BookingController::class, 'agreement']);
    Route::get('/bookings/{booking}/refund', [BookingController::class, 'refundPreview']);
    Route::post('/bookings/{booking}/cancel', [BookingController::class, 'cancel']);

    // Payment Level 1 (gated, off by default): prompt the payer's phone to pay the vendor's own shortcode
    Route::middleware(StkPushEnabled::class)->group(function () {
        Route::post('/budget/{item}/stk-push', [StkPushController::class, 'start'])->middleware('throttle:10,1,stk-push');
        Route::get('/stk-requests/{stkRequest}', [StkPushController::class, 'show']);
    });

    Route::get('/guest-stays', [GuestStayController::class, 'index']);
    Route::get('/guest-stays/room-list', [GuestStayController::class, 'roomList']);
    Route::post('/guest-stays', [GuestStayController::class, 'store']);
    Route::put('/guest-stays/{stay}', [GuestStayController::class, 'update']);
    Route::delete('/guest-stays/{stay}', [GuestStayController::class, 'destroy']);
    Route::get('/suggestions', [SuggestionController::class, 'index']);
    Route::post('/suggestions/{suggestion}/accept', [SuggestionController::class, 'accept']);
    Route::post('/suggestions/{suggestion}/dismiss', [SuggestionController::class, 'dismiss']);

    Route::get('/tasks', [TaskController::class, 'index']);
    Route::post('/tasks', [TaskController::class, 'store']);
    Route::post('/tasks/suggested', [TaskController::class, 'suggest']);
    Route::put('/tasks/{task}', [TaskController::class, 'update']);
    Route::post('/tasks/{task}/toggle', [TaskController::class, 'toggle']);
    Route::delete('/tasks/{task}', [TaskController::class, 'destroy']);

    // Documents: upload paperwork, review what Naoa read, confirm it into the budget
    Route::get('/documents', [DocumentController::class, 'index']);
    Route::post('/documents', [DocumentController::class, 'store'])->middleware('throttle:30,1,documents-upload');
    Route::get('/documents/{document}', [DocumentController::class, 'show']);
    Route::get('/documents/{document}/file', [DocumentController::class, 'file']);
    Route::post('/documents/{document}/retry', [DocumentController::class, 'retry']);
    Route::post('/documents/{document}/confirm', [DocumentController::class, 'confirm']);
    Route::post('/documents/{document}/reject', [DocumentController::class, 'reject']);
    Route::delete('/documents/{document}', [DocumentController::class, 'destroy']);

    // Pasted M-Pesa and bank messages: read, review, record
    Route::post('/payment-messages/parse', [PaymentMessageController::class, 'parse']);
    Route::post('/payment-messages/read-files', [PaymentMessageController::class, 'readFiles'])->middleware('throttle:30,1,payment-files');
    Route::post('/payment-messages/confirm', [PaymentMessageController::class, 'confirm']);

    // FAQs: the OKJT kit's (Okjt\Kit\Content\Faq, per wedding)
    Route::group(['prefix' => 'faqs'], function () {
        Route::post('/', [FaqController::class, 'store']);
        Route::put('/reorder', [FaqController::class, 'reorder']);
        Route::put('/{id}', [FaqController::class, 'update'])->whereNumber('id');
        Route::delete('/{id}', [FaqController::class, 'destroy'])->whereNumber('id');
    });

    // Emergency Numbers Management (admin)
    Route::group(['prefix' => 'emergency-numbers'], function () {
        Route::post('/', [EmergencyNumberController::class, 'store']);
        Route::put('/{id}', [EmergencyNumberController::class, 'update']);
        Route::delete('/{id}', [EmergencyNumberController::class, 'destroy']);
    });

    // Media Upload
    Route::post('/upload', [MediaController::class, 'upload']);

    // Settings Management (admin)
    Route::get('/settings', [SettingController::class, 'index']);
    Route::post('/settings', [SettingController::class, 'update']);

    // Polaroid Images (Admin)
    Route::post('/polaroid-images', [PolaroidImageController::class, 'store']);
    Route::post('/polaroid-images/live', [PolaroidImageController::class, 'storeLive']);
    Route::match(['put', 'patch'], '/polaroid-images/{id}', [PolaroidImageController::class, 'update']);
    Route::delete('/polaroid-images/{id}', [PolaroidImageController::class, 'destroy']);

    // Auto-Translation Support
    Route::post('/translate', [TranslateController::class, 'translate']);

    // Analytics
    Route::get('/analytics', [AnalyticsController::class, 'getStats']);

    // Exports
    Route::get('/export/guests', [ExportController::class, 'exportGuestsExcel']);
    Route::get('/export/guest-tracker', [ExportController::class, 'exportGuestTracker']);
    Route::get('/export/vendor-pdf', [ExportController::class, 'exportVendorPdf']);

    // QR Check-in
    Route::group(['prefix' => 'checkin'], function () {
        Route::post('/guests/{guest}/generate-qr', [CheckInController::class, 'generateQR']);
        Route::post('/scan', [CheckInController::class, 'checkIn']);
        Route::get('/stats', [CheckInController::class, 'getStats']);
        Route::get('/guests', [CheckInController::class, 'getCheckedInGuests']);
    });

    // Song Requests (Admin Management)
    Route::group(['prefix' => 'song-requests-admin'], function () {
        Route::patch('/{songRequest}/played', [SongRequestController::class, 'markPlayed']);
        Route::delete('/{songRequest}', [SongRequestController::class, 'destroy']);
    });

    // The couple's playlist
    Route::group(['prefix' => 'playlist-admin'], function () {
        Route::get('/', [PlaylistController::class, 'manage']);
        Route::post('/', [PlaylistController::class, 'store']);
        Route::put('/reorder', [PlaylistController::class, 'reorder']);
        Route::delete('/{playlistSong}', [PlaylistController::class, 'destroy']);
    });

    // What played, and when ("What was that song?")
    Route::group(['prefix' => 'played-songs-admin'], function () {
        Route::get('/', [PlayedSongController::class, 'manage']);
        Route::post('/', [PlayedSongController::class, 'store']);
        Route::delete('/{playedSong}', [PlayedSongController::class, 'destroy']);
    });

    // Guestbook (Admin Management)
    Route::group(['prefix' => 'guestbook-admin'], function () {
        Route::patch('/{guestbookEntry}/approve', [GuestbookController::class, 'approve']);
        Route::delete('/{guestbookEntry}', [GuestbookController::class, 'destroy']);
    });

    // Enquiry Management (Admin): the OKJT kit's contact messages, per wedding
    Route::group(['prefix' => 'enquiries'], function () {
        Route::get('/', [ContactMessageController::class, 'index']);
        Route::get('/{id}', [ContactMessageController::class, 'show'])->whereNumber('id');
        Route::post('/{id}/reply', [ContactMessageController::class, 'reply'])->whereNumber('id');
        Route::patch('/{id}', [ContactMessageController::class, 'update'])->whereNumber('id');
        Route::delete('/{id}', [ContactMessageController::class, 'destroy'])->whereNumber('id');
    });

    // 2FA Routes
    Route::post('/2fa/setup', [TwoFactorController::class, 'setup']);
    Route::post('/2fa/confirm', [TwoFactorController::class, 'confirm']);
    Route::post('/2fa/disable', [TwoFactorController::class, 'disable']);
    // Recovery codes: for signing in without the authenticator app (each works once).
    Route::get('/2fa/recovery-codes', [TwoFactorController::class, 'recoveryCodes']);
    Route::post('/2fa/recovery-codes', [TwoFactorController::class, 'regenerateRecoveryCodes']);

    // Collaboration: presence + module badges, invitations, version history
    Route::post('/collaboration/heartbeat', [CollaborationController::class, 'heartbeat']);
    Route::get('/collaborators', [CollaborationController::class, 'collaborators']);
    Route::middleware(EnforceRole::class.':owner')->group(function () {
        // Privacy (plan §4.11): retention dates, deleting uploaded files, erasure requests
        Route::get('/privacy', [PrivacyController::class, 'show']);
        Route::post('/privacy/documents/delete-files', [PrivacyController::class, 'deleteDocumentFiles']);
        Route::delete('/documents/{document}/file', [PrivacyController::class, 'deleteDocumentFile']);
        Route::post('/privacy/erasure-requests', [PrivacyController::class, 'store']);
        Route::post('/privacy/erasure-requests/{erasureRequest}/complete', [PrivacyController::class, 'complete']);
        Route::post('/collaborators/invite', [CollaborationController::class, 'invite']);
        Route::patch('/collaborators/{user}/role', [CollaborationController::class, 'updateRole']);
    });
    Route::get('/revisions', [RevisionController::class, 'index']);
    Route::post('/revisions/{revision}/restore', [RevisionController::class, 'restore']);

    // Notification Routes (admin)
    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::post('/notifications/mark-read', [NotificationController::class, 'markAllRead']);

    // Test Routes (Admin)
    Route::post('/test/email', [TestController::class, 'sendTestEmail']);
    // Was public: anyone could make Naoa email any address. Signed-in staff only, like the other Test Lab tools.
    Route::post('/test/flight-notification', [TestController::class, 'sendTestFlightNotification'])->middleware('throttle:10,1');
    Route::get('/test/health', [TestController::class, 'healthCheck']);
    Route::get('/test/stats', [TestController::class, 'stats']);
    Route::post('/test/simulate/live-update', [TestController::class, 'simulateLiveUpdate']);
    Route::post('/test/simulate/polaroid', [TestController::class, 'simulatePolaroid']);
});
