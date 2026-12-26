<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\NaoaSignIn;
use App\Models\Account;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Validation\Rule;
use Okjt\Kit\Http\Controllers\AuthController as KitAuthController;

/**
 * Signing in, two-step codes, signing up, signing out and who you are: the
 * OKJT kit's controller. Naoa's sign-up also makes your account (a couple, a
 * planning business, or a vendor with a storefront), and signing in hands back
 * your weddings (and a vendor's storefront).
 */
class AuthController extends KitAuthController
{
    use NaoaSignIn;

    protected function registrationRules(): array
    {
        return [
            'account_type' => ['required', Rule::in([Account::TYPE_COUPLE, Account::TYPE_PLANNER, Account::TYPE_VENDOR])],
            'business_name' => 'nullable|required_if:account_type,planner,vendor|string|max:120',
            'accept_terms' => 'accepted',
        ];
    }

    /** Sign up for Naoa: your login and your account (a couple, or a planning business). */
    protected function registered(Model $user, array $validated): array
    {
        $account = WeddingController::newAccount(
            $user,
            $validated['account_type'],
            $validated['account_type'] === Account::TYPE_COUPLE ? $user->name : $validated['business_name'],
        );
        if ($account->type === Account::TYPE_VENDOR) {
            MyStorefrontController::storefrontFor($user);
        }

        return ['account' => ['id' => $account->id, 'name' => $account->name, 'type' => $account->type]];
    }

    protected function currentUser(Model $user): array
    {
        return $user->signedInPayload() + $user->toArray() + [
            'weddings' => WeddingController::listFor($user),
        ];
    }

    /** A vendor's storefront in brief, so the app can open it after signing in. */
    public static function storefrontSummary(Model $user): ?array
    {
        $account = $user->accounts()->where('type', Account::TYPE_VENDOR)->first();
        $s = $account?->storefront;

        return $s ? ['id' => $s->id, 'slug' => $s->slug, 'name' => $s->displayName(), 'status' => $s->status] : null;
    }
}
