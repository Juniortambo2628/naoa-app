<?php

namespace App\Http\Controllers\Api;

use App\Billing\Limits;
use App\Models\Wedding;
use Illuminate\Database\Eloquent\Model;
use Okjt\Kit\Http\Controllers\BillingController as KitBillingController;

/**
 * Plans and payments for the account you own: the OKJT kit's (Paystack
 * checkout, verifying, the webhook). Naoa's billing page shows weddings,
 * and each wedding's guests and collaborators.
 */
class BillingController extends KitBillingController
{
    protected function usage(Model $account): array
    {
        return [
            'weddings' => Limits::used('weddings', $account),
            'per_wedding' => $account->weddings()->orderBy('name')->get()->map(fn (Wedding $w) => [
                'id' => $w->id,
                'name' => $w->name,
                'guests' => Limits::used('guests', $account, $w),
                'collaborators' => Limits::used('collaborators', $account, $w),
            ])->all(),
        ];
    }
}
