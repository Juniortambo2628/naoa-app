<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * A wedding's booking of a storefront: which service or package (and, for a
 * venue, which space), for which event, at what price, and the date the
 * vendor delivers. Made when the couple accepts the storefront's terms; the
 * vendor then confirms or declines it.
 */
class Booking extends Model
{
    use Concerns\BelongsToWedding;

    public const ACCEPTED = 'accepted';

    public const CONFIRMED = 'confirmed';

    public const DECLINED = 'declined';

    public const CANCELLED = 'cancelled';

    protected $fillable = [
        'storefront_id', 'storefront_service_id', 'package', 'venue_space_id', 'event_id', 'vendor_id', 'budget_item_id',
        'contract_id', 'status', 'price', 'guests', 'event_date', 'start_time', 'end_time', 'delivery_date', 'notes',
        'vendor_note', 'booked_by', 'vendor_responded_at',
    ];

    protected $casts = [
        'price' => 'float',
        'event_date' => 'date:Y-m-d',
        'delivery_date' => 'date:Y-m-d',
        'vendor_responded_at' => 'datetime',
    ];

    public function storefront(): BelongsTo
    {
        return $this->belongsTo(Storefront::class);
    }

    public function service(): BelongsTo
    {
        return $this->belongsTo(StorefrontService::class, 'storefront_service_id');
    }

    public function space(): BelongsTo
    {
        return $this->belongsTo(VenueSpace::class, 'venue_space_id');
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function vendor(): BelongsTo
    {
        return $this->belongsTo(Vendor::class);
    }

    public function budgetItem(): BelongsTo
    {
        return $this->belongsTo(BudgetItem::class);
    }

    public function contract(): BelongsTo
    {
        return $this->belongsTo(Contract::class);
    }

    public function acceptance(): HasOne
    {
        return $this->hasOne(TermsAcceptance::class)->where('decision', 'accepted');
    }

    public function bookedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'booked_by');
    }
}
