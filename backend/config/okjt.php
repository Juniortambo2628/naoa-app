<?php

/*
 * Naoa's settings for the OKJT server kit (okjt/laravel-kit): a workspace is
 * a wedding, its people are in wedding_user, and requests name it with the
 * X-Wedding header (the wedding's slug, as in /w/{slug}).
 */
return [

    'user_model' => App\Models\User::class,

    'workspace' => [
        'model' => App\Models\Wedding::class,
        'foreign_key' => 'wedding_id',
        'members_table' => 'wedding_user',
        'scope' => 'wedding',
        'header' => 'X-Wedding',
        'query' => 'wedding',
        'folder' => 'weddings',

        // API routes that never need a wedding.
        'open_routes' => [
            'api/login',
            'api/verify-2fa',
            // Signing in with Google and proving an email address are about the
            // person, not a wedding: the browser arrives without an X-Wedding
            // header (Google's redirect certainly never sends one).
            'api/auth/google',
            'api/auth/google/*',
            'api/email/verify',
            'api/email/resend',
            'api/logout',
            'api/user',
            'api/me/*',
            'api/2fa/*',
            'api/collaborators/accept',
            'api/register',
            'api/weddings',
            'api/weddings/*',
            'api/backups',
            'api/backups/*',
            'api/calendar/ics',
            'api/plans',
            'api/site/*',
            'api/paystack/webhook',
            'api/billing',
            'api/billing/*',
            'api/console/*',
            'api/team',
            'api/team/*',
            // Community notes on the traditions guide belong to Naoa, not a wedding.
            'api/contributions',
            'api/contributions/*',
            'api/traditions/*/contributions',
            // Storefronts belong to vendor accounts; the directory is public.
            'api/my-storefront',
            'api/my-storefront/*',
            'api/storefronts',
            'api/storefronts/*',
            // Safaricom's STK Push results (Level 1, gated): no wedding header, no sign-in.
            'api/daraja/*',
            // A page that broke, sent without headers as it closes.
            'api/client-errors',
        ],
    ],

    'roles' => [
        'owner' => App\Models\User::ROLE_OWNER,
        'viewer' => App\Models\User::ROLE_VIEWER,
        'all' => App\Models\User::ROLES,

        // Writes a viewer may still make: their own session, account security,
        // presence, and marking their notifications read.
        'viewer_writes' => [
            'api/logout',
            'api/collaboration/heartbeat',
            'api/2fa/*',
            'api/notifications/mark-read',
            // Gated by account ownership in the controller, not by wedding role.
            'api/billing/checkout',
            'api/team',
            'api/team/*',
            'api/my-storefront',
            'api/my-storefront/*',
        ],
    ],

    'label' => 'wedding',
    'messages' => [
        'not_found' => 'This wedding could not be found.',
        'unavailable' => 'This wedding website isn’t available.',
        'unpublished' => 'This wedding website isn’t published yet.',
        'none_selected' => 'No wedding selected.',
        'no_access' => 'You don\'t have access to this wedding.',
        'inactive' => 'This wedding is not active.',
        'owners_only' => 'Only owners can do this.',
        'view_only' => 'You have view-only access.',
        'superadmin_only' => 'Only Naoa administrators can do this.',
        'confirm_address' => 'Type the wedding’s web address exactly to confirm.',
        'no_account' => 'You don’t own a Naoa account.',
        'plan_limit' => 'Your plan includes up to :max :limit. Upgrade to add more.',
        'trial_limit' => 'The Naoa trial includes up to :max :limit. Contact the Naoa team for full access.',
        'team_owners_only' => 'Teams are for planner accounts, managed by their owners.',
        'sign_in_expired' => 'That sign-in link expired — try Google again.',
        'account_not_found' => 'Account not found.',
    ],

    'collaboration' => [
        'online_seconds' => 60,
        'invite_days' => 7,
        'default_role' => App\Models\User::ROLE_EDITOR,
        // Modules that can show a "new changes" badge (keys match Revision::module).
        'badge_modules' => [
            'guests', 'rsvps', 'seating', 'design', 'content', 'modules', 'gallery',
            'schedule', 'faqs', 'songs', 'guestbook', 'enquiries', 'gifts', 'settings', 'emails',
            'budget', 'tasks', 'team', 'stays',
        ],
        'visits_table' => 'admin_module_visits',
        'token_name' => 'wedding-admin',
    ],

    'auth' => [
        'token_name' => 'wedding-admin',
        'welcome' => 'Welcome to Naoa — check your inbox to verify your email.',
        'new_user_name' => 'Naoa user',
        'social' => [
            'return_path' => '/auth/google',
            'code_minutes' => 5,
        ],
    ],

    'notifications' => [
        'model' => App\Models\Notification::class,
    ],

    // A planning business's team: staff on all its weddings or on chosen ones.
    'accounts' => [
        'model' => App\Models\Account::class,
        'members_table' => 'account_user',
        'foreign_key' => 'account_id',
        'owner_role' => 'owner',
        'staff_role' => 'staff',
        'staff_workspace_roles' => ['editor', 'viewer', 'owner'],
        'fields' => [
            'all' => 'all_weddings',
            'role' => 'wedding_role',
            'ids' => 'wedding_ids',
            'list' => 'weddings',
        ],
    ],

    // Billing: plans and prices stay in config/naoa.php (billing, paystack).
    'billing' => [
        'settings_from' => 'naoa.billing',
        'paystack_from' => 'naoa.paystack',
        'reference_prefix' => 'naoa_',
        'return_path' => '/billing',
        'channels' => ['card', 'mobile_money'],
        'receipt_mail' => App\Mail\PaymentReceipt::class,
        'payment_model' => App\Models\Payment::class,
        'limits' => App\Billing\Limits::class,
    ],

    'console' => [
        'statuses' => ['active', 'suspended', 'archived'],
        'audit_model' => App\Models\ConsoleAuditLog::class,
    ],

    // Browser errors (storage/logs/client-errors-*.log, 7 days). Nothing is kept
    // from the pages emailed links and Google open. The same pages are named in
    // frontend/src/utils/errorReports.js.
    'client_errors' => [
        'skip_paths' => ['verify-email', 'accept-invite', 'auth/google', 'w/-/admin/accept-invite'],
        'channel' => 'okjt_client',
    ],

    // Backups: Naoa's BackupService (config/backups.php for off-site copies).
    // auto: safety backups before restores, merges and imports; off in tests.
    'backups' => [
        'service' => App\Services\BackupService::class,
        'auto' => env('AUTO_BACKUPS', true),
        'mail' => App\Mail\BackupCreated::class,
        'skipped_tables' => [
            'migrations', 'personal_access_tokens', 'sessions', 'cache', 'cache_locks',
            'jobs', 'job_batches', 'failed_jobs', 'password_reset_tokens',
        ],
    ],

    'revisions' => [
        'model' => App\Models\Revision::class,
        'coalesce_minutes' => 10,
        'keep_days' => 180,
    ],

    // FAQs, on the kit (Okjt\Kit\Content\Faq): Naoa's own faqs table, one
    // list per wedding.
    'faqs' => ['table' => 'faqs', 'per_workspace' => true],

    // Enquiries, on the kit's contact form (Okjt\Kit\Content\ContactMessage):
    // per wedding, `type` is the topic, the team is told at the mail-from
    // address, and both emails are Naoa's own branded ones.
    'contact' => [
        'notify_email' => env('MAIL_FROM_ADDRESS'),
        'topics' => ['guest', 'vendor', 'other'],
        'keep_days' => null,
        'honeypot' => 'website',
        'thanks' => 'Your message has been sent successfully!',
        'per_workspace' => true,
        'received_notification' => App\Notifications\EnquiryReceivedNotification::class,
        'reply_notification' => App\Notifications\EnquiryReplyNotification::class,
    ],

    /*
     * Payment Level 1 (plan §4.5, Phase 7), on the kit's M-Pesa: Naoa starts
     * an M-Pesa STK Push into a vendor's OWN paybill or till (the payee,
     * App\Payments\StorefrontPaybills); the money goes straight to the vendor
     * and Naoa only receives the confirmation. GATED by the `mpesa` switch
     * (NAOA_STK_PUSH): keep it off until a lawyer-reviewed written enquiry to
     * CBK (P13) and an accountant's view on withholding tax (T4) say it may go
     * live. While off, every Level 1 endpoint but Safaricom's callback answers
     * 404, nothing calls Safaricom, and nothing is scheduled to.
     */
    'switches' => [
        'mpesa' => [
            'label' => 'M-Pesa prompts to vendors',
            'description' => 'Couples can pay a vendor\'s own paybill or till by an M-Pesa prompt (payment Level 1).',
            'default' => (bool) env('NAOA_STK_PUSH', false),
        ],
        'whatsapp' => [
            'label' => 'RSVP reminders on WhatsApp',
            'description' => 'Guests who haven\'t answered can ask for one reminder to RSVP on WhatsApp.',
            'default' => (bool) env('NAOA_WHATSAPP_REMINDERS', false),
        ],
    ],

    // Reminders to RSVP (App\Support\RsvpReminder, docs/whatsapp.md), on the
    // kit's WhatsApp. Without a token nothing leaves the server.
    'whatsapp' => [
        'switch' => 'whatsapp',
        'token' => env('OKJT_WHATSAPP_TOKEN'),
        'phone_number_id' => env('OKJT_WHATSAPP_PHONE_NUMBER_ID'),
        'language' => env('OKJT_WHATSAPP_LANGUAGE', 'en'),
        'templates' => [],
        'api_version' => 'v21.0',
        'http_timeout' => 20,
        'gateway' => env('OKJT_WHATSAPP_TOKEN')
            ? Okjt\Kit\Messaging\WhatsApp\CloudApiGateway::class
            : Okjt\Kit\Messaging\WhatsApp\LogGateway::class,
    ],
    'mpesa' => [
        'switch' => 'mpesa',
        // Daraja (Safaricom's API): one Naoa account, an app per vendor
        // shortcode, each shortcode's own passkey (kept on the storefront).
        'env' => env('OKJT_MPESA_ENV', str_contains((string) env('DARAJA_BASE_URL', ''), 'api.safaricom.co.ke') ? 'production' : 'sandbox'),
        'consumer_key' => env('DARAJA_CONSUMER_KEY'),
        'consumer_secret' => env('DARAJA_CONSUMER_SECRET'),
        'shortcode' => null,
        'type' => 'paybill',
        'till_number' => null,
        'passkey' => null,
        // Where Safaricom posts results (each prompt adds its own token): the
        // address Naoa has always used.
        'callback_base' => env('OKJT_MPESA_CALLBACK_BASE'),
        'callback_path' => 'api/daraja/stk-callback',
        'reference' => 'NAOA',
        'description' => 'Wedding',
        'min_amount' => 1,
        'max_amount' => 250000,
        'pending_timeout' => 300,
        'http_timeout' => 20,
        'per_workspace' => true,
        'reconcile' => true,
        'gateway' => Okjt\Kit\Payments\Mpesa\DarajaGateway::class,
        'payees' => App\Payments\StorefrontPaybills::class,
    ],

    // Privacy (plan §4.11), on the kit: requests to delete someone's data,
    // per wedding, due within naoa.retention.erasure_days and completed
    // automatically at the deadline (okjt:retention). What erasing removes is
    // GuestErasureEraser. The guest-data and financial dates stay Naoa's own
    // (naoa:retention), so the kit runs no retention rules here.
    'privacy' => [
        'erasure_days' => (int) env('NAOA_ERASURE_DAYS', 14),
        'erasers' => [App\Services\Privacy\GuestErasureEraser::class],
        'retention' => [],
        'auto_complete' => true,
        'notify_email' => null,
        'honeypot' => 'website',
        'thanks' => null,
        'per_workspace' => true,
        'received_notification' => Okjt\Kit\Privacy\ErasureRequested::class,
    ],
];
