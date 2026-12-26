<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One check Naoa ran on a storefront's business details, with its result:
 *
 * - `kra_pin_format`: the PIN has KRA's shape (A or P, nine digits, a letter)
 *   and its first letter fits the business type;
 * - `kra_pin_lookup`: KRA's PIN checker returned a taxpayer name that matches
 *   the legal name (only when a checker is configured);
 * - `brs_cr12`: a company's CR12 was uploaded (pending) and reviewed by Naoa
 *   staff (passed or failed).
 */
class StorefrontVerification extends Model
{
    public const PASSED = 'passed';

    public const FAILED = 'failed';

    public const PENDING = 'pending';

    public const UNAVAILABLE = 'unavailable';

    protected $fillable = ['storefront_id', 'check', 'status', 'value', 'detail', 'document_path', 'checked_at', 'checked_by'];

    protected $casts = ['checked_at' => 'datetime'];

    protected $hidden = ['document_path'];

    public function storefront(): BelongsTo
    {
        return $this->belongsTo(Storefront::class);
    }

    /** What the badge says: the check and its date, never a bare "Verified". */
    public function badge(): string
    {
        $date = $this->checked_at?->format('j M Y');

        return match ($this->check) {
            'kra_pin_format' => "KRA PIN format checked, {$date}",
            'kra_pin_lookup' => "KRA PIN matched to {$this->detail}, {$date}",
            'brs_cr12' => "Company registration (CR12) checked by Naoa, {$date}",
            default => "{$this->check} checked, {$date}",
        };
    }
}
