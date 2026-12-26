<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * A file uploaded for Naoa to read: a quotation, invoice, receipt or other
 * paperwork. It moves through real processing stages, which the dashboard
 * shows as they happen, and nothing it contains reaches the budget until a
 * person has reviewed and confirmed it.
 */
class Document extends Model
{
    use Concerns\BelongsToWedding;

    /** Where the document is in its life. */
    public const STATUSES = ['queued', 'reading', 'needs_review', 'confirmed', 'rejected', 'failed', 'duplicate'];

    /** The processing stages, in order; the dashboard names each one. */
    /** Documents someone has finished with: their file can be deleted, keeping what was read from it (plan §4.11). */
    public const FINISHED_STATUSES = ['confirmed', 'rejected', 'failed', 'duplicate'];

    public const STAGES = ['uploaded', 'reading', 'checking', 'matching', 'ready'];

    public const KINDS = ['quote', 'invoice', 'receipt', 'contract', 'programme', 'room_list', 'key_persons', 'other'];

    /** Kinds about the plan (people, rooms, programme) rather than money: confirmed by PlanApplier. */
    public const PLAN_KINDS = ['programme', 'room_list', 'key_persons'];

    /** Types Naoa can read. */
    public const MIMES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/gif'];

    protected $fillable = [
        'uploaded_by', 'disk', 'path', 'original_name', 'mime', 'size', 'sha256', 'kind', 'status',
        'stage', 'stage_log', 'duplicate_of_id', 'error', 'confirmed_at', 'confirmed_by',
    ];

    protected $casts = [
        'stage_log' => 'array',
        'confirmed_at' => 'datetime',
        'file_deleted_at' => 'datetime',
        'size' => 'integer',
    ];

    protected $hidden = ['disk', 'path', 'sha256'];

    public function extraction(): HasOne
    {
        return $this->hasOne(DocumentExtraction::class)->latestOfMany();
    }

    public function duplicateOf(): BelongsTo
    {
        return $this->belongsTo(self::class, 'duplicate_of_id');
    }

    public function bill(): HasOne
    {
        return $this->hasOne(Bill::class);
    }

    /** Move to a processing stage and note when it started. */
    public function enterStage(string $stage, ?string $status = null): void
    {
        $log = $this->stage_log ?? [];
        $log[] = ['stage' => $stage, 'at' => now()->toIso8601String()];
        $this->forceFill(['stage' => $stage, 'stage_log' => $log] + ($status ? ['status' => $status] : []))->save();
    }

    public function isOpen(): bool
    {
        return in_array($this->status, ['queued', 'reading', 'needs_review'], true);
    }
}
