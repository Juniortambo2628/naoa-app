<?php

namespace App\Http\Controllers\Api;

use App\Http\Resources\NotificationResource;
use Illuminate\Support\Collection;
use Okjt\Kit\Http\Controllers\NotificationController as KitNotificationController;

/** The dashboard's bell: the OKJT kit's controller, with Naoa's links to the page each one is about. */
class NotificationController extends KitNotificationController
{
    protected function present(Collection $notifications): mixed
    {
        return NotificationResource::collection($notifications);
    }
}
