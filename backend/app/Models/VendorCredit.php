<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Money a vendor has received that isn't against a budget line yet: paid
 * before there was a bill, or an overpayment. It becomes a payment only when
 * a person applies it to a budget line.
 */
class VendorCredit extends Model
{
    use Concerns\BelongsToWedding;

    protected $fillable = ['vendor_id', 'document_id', 'amount', 'paid_on', 'method', 'reference', 'budget_payment_id', 'applied_at'];

    protected $casts = [
        'amount' => 'float',
        'paid_on' => 'date:Y-m-d',
        'applied_at' => 'datetime',
    ];

    public function vendor(): BelongsTo
    {
        return $this->belongsTo(Vendor::class);
    }
}
