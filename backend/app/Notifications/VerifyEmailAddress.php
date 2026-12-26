<?php

namespace App\Notifications;

use Okjt\Kit\Auth\VerifyEmail;

/**
 * The verification email: the OKJT kit's. Its signed link opens the app's
 * /verify-email page, which posts the link's parts to /api/email/verify.
 */
class VerifyEmailAddress extends VerifyEmail {}
