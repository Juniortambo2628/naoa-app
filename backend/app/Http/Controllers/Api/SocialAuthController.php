<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\NaoaSignIn;
use App\Models\Account;
use Illuminate\Database\Eloquent\Model;
use Laravel\Socialite\Contracts\User as SocialUser;
use Okjt\Kit\Http\Controllers\SocialAuthController as KitSocialAuthController;

/**
 * Google sign-in: the OKJT kit's controller. A first sign-in also makes your
 * account (a couple; a business can be added later in settings), and signing
 * in hands back your weddings.
 */
class SocialAuthController extends KitSocialAuthController
{
    use NaoaSignIn;

    protected function joined(Model $user, SocialUser $social): void
    {
        Account::create([
            'name' => $user->name,
            'type' => Account::TYPE_COUPLE,
        ])->members()->attach($user->id, ['role' => config('okjt.roles.owner')]);
    }
}
