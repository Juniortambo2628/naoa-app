<?php

namespace App\Models;

use Okjt\Kit\Billing\Payment as KitPayment;

/** One Paystack payment for an account's plan: the OKJT kit's, its receipt once paid. */
class Payment extends KitPayment {}
