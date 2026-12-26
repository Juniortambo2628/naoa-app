<?php

namespace App\Http\Controllers\Api\Concerns;

use App\Http\Controllers\Api\WeddingController;
use Illuminate\Database\Eloquent\Model;

/** What every way of signing in to Naoa hands back: who you are, and the weddings you can open. */
trait NaoaSignIn
{
    protected function signedIn(Model $user): array
    {
        return [
            'user' => $user->signedInPayload(),
            'weddings' => WeddingController::listFor($user),
        ];
    }
}
