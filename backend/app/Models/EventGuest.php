<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A guest invited to one event. For the main event only `role` is used —
 * its answers stay on the guest (see Event); for every other event this row
 * holds the guest's answer, seat and check-in.
 */
class EventGuest extends Model
{
    use Concerns\BelongsToWedding;

    protected $table = 'event_guest';

    public const STATUSES = ['pending', 'confirmed', 'declined'];

    public const CHANNELS = ['email', 'whatsapp', 'sms', 'in_person'];

    protected $fillable = [
        'wedding_id',
        'event_id',
        'guest_id',
        'role',
        'rsvp_status',
        'rsvp_message',
        'plus_ones_allowed',
        'invited_via',
        'table_id',
        'checked_in_at',
        'responded_at',
    ];

    protected $casts = [
        'plus_ones_allowed' => 'integer',
        'checked_in_at' => 'datetime',
        'responded_at' => 'datetime',
    ];

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function guest(): BelongsTo
    {
        return $this->belongsTo(Guest::class);
    }

    public function table(): BelongsTo
    {
        return $this->belongsTo(Table::class);
    }
}
