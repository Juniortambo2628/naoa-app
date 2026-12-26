<?php

namespace App\Events;

use App\Events\Concerns\WeddingChannels;
use App\Models\PageContent;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class PageContentUpdated implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels, WeddingChannels;

    public $content;

    /**
     * Create a new event instance.
     */
    public function __construct(PageContent $content)
    {
        $this->content = $content;
    }

    /**
     * Get the channels the event should broadcast on.
     *
     * @return array<int, \Illuminate\Broadcasting\Channel>
     */
    public function broadcastOn(): array
    {
        return [
            $this->weddingChannel('content-updates', $this->content->wedding_id),
        ];
    }

    public function broadcastAs()
    {
        return 'content.updated';
    }
}
