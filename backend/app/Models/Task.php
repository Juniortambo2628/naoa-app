<?php

namespace App\Models;

use App\Models\Concerns\RecordsRevisions;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A to-do for the wedding, optionally assigned to one of its people and with a reminder. */
class Task extends Model
{
    use Concerns\BelongsToWedding;
    use HasFactory, RecordsRevisions;

    public const CATEGORIES = ['general', 'traditional', 'guests', 'vendors', 'budget', 'legal', 'attire', 'day-of', 'after'];

    public const PRIORITIES = ['low', 'normal', 'high'];

    protected string $revisionModule = 'tasks';

    protected $fillable = [
        'title', 'notes', 'category', 'priority', 'due_date', 'remind_at', 'reminded_at',
        'assigned_to', 'created_by', 'completed_at', 'completed_by', 'budget_item_id', 'order',
        'payment_stage_id', 'contract_id', 'due_rule', 'due_offset_days',
    ];

    protected $casts = [
        'due_date' => 'date:Y-m-d',
        'remind_at' => 'datetime',
        'reminded_at' => 'datetime',
        'completed_at' => 'datetime',
    ];

    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }

    public function budgetItem(): BelongsTo
    {
        return $this->belongsTo(BudgetItem::class);
    }

    /** Open tasks whose reminder time has come and that haven't been reminded yet. */
    public function scopeDueForReminder(Builder $query): Builder
    {
        return $query->whereNull('completed_at')->whereNull('reminded_at')
            ->whereNotNull('remind_at')->where('remind_at', '<=', now());
    }

    public function revisionIgnored(): array
    {
        return ['reminded_at'];
    }
}
