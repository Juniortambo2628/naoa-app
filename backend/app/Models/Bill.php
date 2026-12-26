<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * One thing bought from a vendor, as billed. Quotes, invoices and their
 * revisions for the same thing form a chain (version_of_id points at the bill
 * a newer one replaced); only the latest is "current" and counts in the budget.
 */
class Bill extends Model
{
    use Concerns\BelongsToWedding;

    public const STATUSES = ['current', 'superseded'];

    protected $fillable = [
        'vendor_id', 'budget_item_id', 'document_id', 'version_of_id', 'kind', 'status', 'number',
        'issued_on', 'due_on', 'valid_until', 'currency', 'total', 'deposit_paid', 'balance', 'terms',
    ];

    protected $casts = [
        'issued_on' => 'date:Y-m-d',
        'due_on' => 'date:Y-m-d',
        'valid_until' => 'date:Y-m-d',
        'total' => 'float',
        'deposit_paid' => 'float',
        'balance' => 'float',
        'terms' => 'array',
    ];

    public function lines(): HasMany
    {
        return $this->hasMany(BillLine::class)->orderBy('order');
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

    public function previous(): BelongsTo
    {
        return $this->belongsTo(self::class, 'version_of_id');
    }
}
