<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Something a storefront sells: its category, exactly what is included, a
 * total price or a starting price (with whether taxes are included), named
 * packages, and priced extras such as overtime per hour or a set-up day.
 */
class StorefrontService extends Model
{
    protected $fillable = [
        'storefront_id', 'category', 'name', 'description', 'inclusions', 'price_type', 'price',
        'price_includes_tax', 'packages', 'extras', 'order',
    ];

    protected $casts = [
        'inclusions' => 'array',
        'packages' => 'array',
        'extras' => 'array',
        'price' => 'float',
        'price_includes_tax' => 'boolean',
    ];

    public function storefront(): BelongsTo
    {
        return $this->belongsTo(Storefront::class);
    }
}
