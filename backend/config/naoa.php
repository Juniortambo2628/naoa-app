<?php

return [
    /*
     * Keeping only what is needed (plan §2.6, §4.11; research L7, the
     * "Retention (L7)" tab). Lawyer to confirm the periods; change them here.
     * - guest_days: guests' personal data is anonymised this many days after
     *   the wedding's last event (names, contacts, messages, travel, location).
     * - financial_years: booking and payment records, and the uploaded bills
     *   and receipts behind them, are deleted this many years after it.
     * - warn_days: owners are emailed this many days before guest data goes.
     * - erasure_days: a person's request to delete their data is completed
     *   within this many days (done automatically if nobody acts).
     */
    'retention' => [
        'guest_days' => (int) env('NAOA_RETENTION_GUEST_DAYS', 30),
        'financial_years' => (int) env('NAOA_RETENTION_FINANCIAL_YEARS', 6),
        'warn_days' => (int) env('NAOA_RETENTION_WARN_DAYS', 14),
        'erasure_days' => (int) env('NAOA_ERASURE_DAYS', 14),
    ],

    /*
     * Show the "coming soon" page instead of the app on every web route
     * (the API and /up keep working). On until the public launch.
     */
    'holding_page' => (bool) env('NAOA_HOLDING_PAGE', false),

    /*
     * Shared hosting has no long-running queue worker, so the scheduler can
     * drain the queue once a minute. On the VPS a PM2 worker does it instead.
     */
    'queue_via_scheduler' => (bool) env('QUEUE_VIA_SCHEDULER', true),

    /*
     * Plans and payments (Paystack). While billing is off, Naoa runs as a
     * trial: every feature, within the trial limits below, and nothing can
     * be bought; the console can give an account a plan by hand to lift
     * them. Turn billing on once prices are set and Paystack keys are in.
     */
    'billing' => [
        'enabled' => (bool) env('NAOA_BILLING_ENABLED', false),
        'currency' => env('NAOA_CURRENCY', 'KES'),

        // The plan every account is on until it pays (and returns to when a
        // paid plan runs out). Its data is never deleted, only limited.
        'default_plan' => 'free',

        // What every account may do while billing is off (null = unlimited).
        'trial_limits' => [
            'guests' => (int) env('NAOA_TRIAL_GUESTS', 50),
            'collaborators' => (int) env('NAOA_TRIAL_COLLABORATORS', 2),
            'weddings' => (int) env('NAOA_TRIAL_WEDDINGS', 3), // planners; a couple's account holds one
        ],

        /*
         * Prices are in the currency's main unit (KES 9,900 = 9900); null =
         * not for sale. `period`: 'one-off' (lasts for the wedding) or a
         * number of months. Limits are per wedding, except `weddings`
         * (per account); null = unlimited.
         *
         * PLACEHOLDER PRICES AND LIMITS: set the real ones before launch.
         */
        'plans' => [
            'free' => [
                'name' => 'Free',
                'for' => ['couple', 'planner'],
                'price' => null,
                'period' => null,
                'limits' => ['guests' => 50, 'collaborators' => 2, 'weddings' => 1],
            ],
            'couple' => [
                'name' => 'Couple',
                'for' => ['couple'],
                'price' => (int) env('NAOA_PRICE_COUPLE', 9900),
                'period' => 'one-off',
                'limits' => ['guests' => 500, 'collaborators' => 10, 'weddings' => 1],
            ],
            'planner' => [
                'name' => 'Planner',
                'for' => ['planner'],
                'price' => (int) env('NAOA_PRICE_PLANNER', 4900),
                'period' => 1,
                'limits' => ['guests' => 500, 'collaborators' => 20, 'weddings' => 20],
            ],
        ],
    ],

    /*
     * Kinds of event Naoa can run. Only weddings are switched on; the others
     * are groundwork: each will bring its own starter sections and words.
     */
    'event_types' => [
        'wedding' => ['name' => 'Wedding', 'enabled' => true],
        'engagement' => ['name' => 'Engagement party', 'enabled' => false],
        'birthday' => ['name' => 'Birthday', 'enabled' => false],
        'corporate' => ['name' => 'Corporate event', 'enabled' => false],
    ],

    /*
     * Google Translate codes the CMS may auto-translate into: Kenya's
     * languages Google supports (Kiswahili, Dholuo, Somali, Oromo/Borana),
     * Kenyan Asian languages and a few international ones. Keep in step with
     * the `mt` codes in frontend/src/config/languages.js.
     */
    'translation_targets' => ['sw', 'luo', 'so', 'om', 'gu', 'hi', 'pa', 'fr', 'de', 'zh-CN', 'zh', 'ms'],

    /* The languages a new wedding's site starts with (Settings › Languages). */
    'default_site_languages' => ['en', 'sw'],

    'paystack' => [
        'secret_key' => env('PAYSTACK_SECRET_KEY'),
        'public_key' => env('PAYSTACK_PUBLIC_KEY'),
        'base_url' => env('PAYSTACK_BASE_URL', 'https://api.paystack.co'),
    ],
];
