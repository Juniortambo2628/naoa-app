<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Okjt\Kit\Notifications\Notification as KitNotification;

/** A dashboard notification for the current wedding: the OKJT kit's model. */
class Notification extends KitNotification
{
    use HasFactory;
}
