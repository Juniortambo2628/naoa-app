<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\NaoaSignIn;
use Okjt\Kit\Http\Controllers\EmailVerificationController as KitEmailVerificationController;

/**
 * Proving an email address (the emailed link lands on the app, which posts
 * the id + hash here), and resending the email: the OKJT kit's controller.
 */
class EmailVerificationController extends KitEmailVerificationController
{
    use NaoaSignIn;
}
