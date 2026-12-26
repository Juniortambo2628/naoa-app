<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\NaoaSignIn;
use Okjt\Kit\Http\Controllers\PasskeyController as KitPasskeyController;

/** Passkeys: the OKJT kit's controller; signing in hands back your weddings. */
class PasskeyController extends KitPasskeyController
{
    use NaoaSignIn;
}
