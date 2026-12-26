<?php

namespace App\Payments;

use App\Models\Storefront;
use Okjt\Kit\Payments\Mpesa\PayeeShortcodes;
use Okjt\Kit\Payments\Mpesa\Shortcode;

/**
 * Where an M-Pesa prompt's money goes in Naoa (the OKJT kit's
 * PayeeShortcodes): always a vendor's own paybill or till, named
 * "storefront:{id}", and only once Naoa staff have marked it live. Never
 * Naoa's: Naoa only starts the prompt and reads the result (payment Level 1).
 */
class StorefrontPaybills implements PayeeShortcodes
{
    public static function payeeFor(Storefront $storefront): string
    {
        return 'storefront:'.$storefront->id;
    }

    /** The storefront a payee names ("storefront:12"), if it still exists. */
    public static function storefrontFor(?string $payee): ?Storefront
    {
        return $payee && preg_match('/^storefront:(\d+)$/', $payee, $m)
            ? Storefront::query()->withoutGlobalScopes()->find((int) $m[1])
            : null;
    }

    public function shortcodeFor(?string $payee, ?int $workspaceId): ?Shortcode
    {
        $storefront = self::storefrontFor($payee);

        return $storefront && $storefront->takesStkPush()
            ? new Shortcode($storefront->stk_shortcode, $storefront->stk_passkey, $storefront->stk_shortcode_type === 'till' ? 'till' : 'paybill')
            : null;
    }
}
