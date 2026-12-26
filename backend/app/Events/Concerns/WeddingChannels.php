<?php

namespace App\Events\Concerns;

use App\Models\Wedding;
use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\PrivateChannel;

/**
 * Every wedding broadcasts on its own channels, so one wedding's live
 * updates never reach another's pages. Public channels are named by the
 * wedding's slug (its guest site is public anyway: /w/{slug}); private ones
 * by its id, and only its people may join them (routes/channels.php).
 */
trait WeddingChannels
{
    /** e.g. "content-updates.amina-tom" */
    protected function weddingChannel(string $name, ?int $weddingId): Channel
    {
        return new Channel($name.'.'.(Wedding::find($weddingId)?->slug ?? 'none'));
    }

    /** e.g. private "wedding.12.guest-tracker" */
    protected function privateWeddingChannel(string $name, ?int $weddingId): PrivateChannel
    {
        return new PrivateChannel('wedding.'.($weddingId ?? 0).'.'.$name);
    }
}
