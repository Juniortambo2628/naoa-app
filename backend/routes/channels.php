<?php

use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('App.Models.User.{id}', function ($user, $id) {
    return (int) $user->id === (int) $id;
});

// A wedding's private channels: only its people may listen.
Broadcast::channel('wedding.{weddingId}.{name}', function ($user, $weddingId) {
    return $user->isMemberOf((int) $weddingId);
});
