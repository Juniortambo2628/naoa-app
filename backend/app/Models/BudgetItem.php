<?php

namespace App\Models;

use App\Models\Concerns\RecordsRevisions;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * One line of the wedding budget: what it's expected to cost (estimated),
 * what it really costs once agreed (actual), and the payments made so far.
 */
class BudgetItem extends Model
{
    use Concerns\BelongsToWedding;
    use HasFactory, RecordsRevisions;

    /** Spending categories, in the order the budget page lists them. */
    public const CATEGORIES = [
        'traditional', 'venue', 'catering', 'attire', 'rings', 'photography', 'decor', 'music',
        'stationery', 'transport', 'beauty', 'accommodation', 'gifts', 'officiant', 'other',
    ];

    /** How each category reads in insights (the dashboard has its own copy). */
    public const LABELS = [
        'traditional' => 'The traditional ceremony', 'venue' => 'The venue', 'catering' => 'Catering',
        'attire' => 'Attire', 'rings' => 'Rings', 'photography' => 'Photo and video', 'decor' => 'Décor and flowers',
        'music' => 'Music and sound', 'stationery' => 'Invitations and printing', 'transport' => 'Transport',
        'beauty' => 'Hair and make-up', 'accommodation' => 'Accommodation', 'gifts' => 'Gifts and favours',
        'officiant' => 'Officiant and registration', 'other' => 'Other costs',
    ];

    protected string $revisionModule = 'budget';

    protected $fillable = ['category', 'name', 'vendor', 'vendor_phone', 'estimated', 'actual', 'due_date', 'notes', 'order'];

    protected $casts = [
        'estimated' => 'float',
        'actual' => 'float',
        'due_date' => 'date:Y-m-d',
    ];

    protected $appends = ['paid', 'cost', 'balance'];

    public function vendorRecord(): BelongsTo
    {
        return $this->belongsTo(Vendor::class, 'vendor_id');
    }

    public function contract(): HasOne
    {
        return $this->hasOne(Contract::class)->latestOfMany();
    }

    public function stages(): HasMany
    {
        return $this->hasMany(PaymentStage::class)->orderBy('order');
    }

    public function bills(): HasMany
    {
        return $this->hasMany(Bill::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(BudgetPayment::class)->orderBy('paid_on');
    }

    public function getPaidAttribute(): float
    {
        // Reversed payments stay on record but don't count.
        return round((float) ($this->relationLoaded('payments')
            ? $this->payments->where('status', '!=', 'reversed')->sum('amount')
            : $this->payments()->where('status', '!=', 'reversed')->sum('amount')), 2);
    }

    /** What this line will cost: the agreed price once known, else the estimate. */
    public function getCostAttribute(): float
    {
        return (float) ($this->actual ?? $this->estimated);
    }

    /** Still to pay on it (never below zero). */
    public function getBalanceAttribute(): float
    {
        return max(0, round($this->cost - $this->paid, 2));
    }
}
