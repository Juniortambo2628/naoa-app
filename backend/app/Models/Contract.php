<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * What was agreed with a vendor for one budget line: the fee, the hours and
 * rules, the payment stages and the deadlines. One per budget line; a newer
 * contract replaces the older one.
 */
class Contract extends Model
{
    use Concerns\BelongsToWedding;

    protected $fillable = [
        'vendor_id', 'budget_item_id', 'document_id', 'value', 'currency', 'signed', 'event_date',
        'follows_wedding_date', 'service_start', 'service_end', 'music_off_by', 'deadlines',
    ];

    protected $casts = [
        'value' => 'float',
        'signed' => 'boolean',
        'follows_wedding_date' => 'boolean',
        'event_date' => 'date:Y-m-d',
        'deadlines' => 'array',
    ];

    public function stages(): HasMany
    {
        return $this->hasMany(PaymentStage::class)->orderBy('order');
    }

    public function vendor(): BelongsTo
    {
        return $this->belongsTo(Vendor::class);
    }

    public function budgetItem(): BelongsTo
    {
        return $this->belongsTo(BudgetItem::class);
    }

    public function document(): BelongsTo
    {
        return $this->belongsTo(Document::class);
    }

    /** "19:00" from the stored time. */
    public function hhmm(string $column): ?string
    {
        return $this->{$column} ? substr((string) $this->{$column}, 0, 5) : null;
    }
}
