<?php

namespace App\Models;

use App\Models\Concerns\RecordsRevisions;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Money paid towards a budget line: a deposit, an instalment or the balance. */
class BudgetPayment extends Model
{
    use Concerns\BelongsToWedding;
    use HasFactory, RecordsRevisions;

    public const METHODS = ['mpesa', 'cash', 'bank', 'card', 'other'];

    /**
     * Where a payment record came from: typed in, read from an uploaded
     * document or a pasted message, a vendor credit, or (Level 1, gated)
     * confirmed by M-Pesa after an STK Push Naoa started (`api`).
     */
    public const SOURCES = ['manual', 'document', 'credit', 'message', 'api'];

    protected string $revisionModule = 'budget';

    protected $fillable = ['budget_item_id', 'amount', 'paid_on', 'method', 'reference', 'note'];

    protected $attributes = ['source' => 'manual', 'status' => 'ok'];

    protected $casts = [
        'amount' => 'float',
        'paid_on' => 'date:Y-m-d',
    ];

    public function item(): BelongsTo
    {
        return $this->belongsTo(BudgetItem::class, 'budget_item_id');
    }

    public function revisionLabel(): string
    {
        return 'Payment for '.($this->item?->name ?? 'a budget item');
    }
}
