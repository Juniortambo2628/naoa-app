<?php

namespace App\Billing;

use App\Models\Guest;
use Illuminate\Database\Eloquent\Model;
use Okjt\Kit\Billing\Limits as KitLimits;
use Okjt\Kit\Workspace\CurrentWorkspace;

/**
 * Checks before adding something the plan counts (the OKJT kit's). Guests
 * and collaborators count per wedding (plus-ones are free: they come with
 * their guest), weddings per account. Nothing already there is ever removed.
 */
class Limits extends KitLimits
{
    public static function used(string $limit, Model $account, ?Model $wedding = null): int
    {
        $wedding ??= CurrentWorkspace::get();

        return match ($limit) {
            'weddings' => $account->weddings()->count(),
            'guests' => $wedding ? Guest::withoutGlobalScope('wedding')->where('wedding_id', $wedding->id)->whereNull('parent_guest_id')->count() : 0,
            default => parent::used($limit, $account, $wedding),
        };
    }
}
