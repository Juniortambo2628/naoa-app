<?php

namespace App\Models;

use App\Models\Concerns\RecordsRevisions;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One stay of one guest: property, room, dates, meal plan and who pays.
 * Guests with the same property and room share it (and its rate).
 */
class GuestStay extends Model
{
    use Concerns\BelongsToWedding;
    use RecordsRevisions;

    protected string $revisionModule = 'stays';

    public const MEAL_PLANS = ['RO' => 'Room only', 'BB' => 'Bed and breakfast', 'HB' => 'Half board', 'FB' => 'Full board'];

    public const PAYERS = ['couple', 'guest', 'family'];

    protected $fillable = ['guest_id', 'property', 'room', 'room_type', 'meal_plan', 'check_in', 'check_out', 'payer', 'rate_per_night', 'notes'];

    protected $casts = [
        'check_in' => 'date:Y-m-d',
        'check_out' => 'date:Y-m-d',
        'rate_per_night' => 'float',
    ];

    public function guest(): BelongsTo
    {
        return $this->belongsTo(Guest::class);
    }

    public function nights(): int
    {
        return max(0, (int) $this->check_in->diffInDays($this->check_out));
    }

    /** The room this stay is in: shared by stays with the same property, room and dates. */
    public function roomKey(): string
    {
        return mb_strtolower(trim($this->property)).'|'.($this->room !== null && $this->room !== ''
            ? mb_strtolower(trim($this->room)).'|'.$this->check_in->toDateString().'|'.$this->check_out->toDateString()
            : 'stay-'.$this->id);
    }
}
