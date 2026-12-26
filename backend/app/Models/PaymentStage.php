<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One instalment of a contract's payment schedule: a share of the fee and
 * when it falls due. Refundable stages (a damage deposit) are money to get
 * back, tracked beside the fee rather than as part of it.
 */
class PaymentStage extends Model
{
    use Concerns\BelongsToWedding;

    protected $fillable = [
        'contract_id', 'budget_item_id', 'label', 'percent', 'amount', 'due_rule',
        'due_offset_days', 'due_date', 'refundable', 'order',
    ];

    protected $casts = [
        'percent' => 'float',
        'amount' => 'float',
        'due_date' => 'date:Y-m-d',
        'refundable' => 'boolean',
    ];

    public function contract(): BelongsTo
    {
        return $this->belongsTo(Contract::class);
    }
}
