<?php

namespace App\Billing;

use Okjt\Kit\Billing\Plans as KitPlans;

/**
 * Naoa's plans (config/naoa.php › billing): the OKJT kit's. While billing is
 * off every account is on the trial, unless the console has given it a plan
 * by hand.
 */
class Plans extends KitPlans {}
