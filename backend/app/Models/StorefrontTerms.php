<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * One version of a storefront's terms. Once a couple has accepted a version
 * it never changes: the vendor's next edit starts a new version.
 *
 * - payment_stages: [{label, percent, due_rule, offset_days, refundable}], the
 *   same rules as a contract's stages (on_signing, before_event, on_the_day,
 *   after_event, on_delivery);
 * - cancellation_by_client: [{days_before, refund_percent}], largest first;
 * - guest_count: {minimum, tolerance_percent, note}; overtime: {rate_per_hour, note};
 * - house_rules (venues): {music_off_by, hire_from, hire_until, setup_from
 *   (day_before | same_day), breakdown_by, breakdown_penalty,
 *   caterer_insurance, no_plastic_walkways, other: [..]}.
 */
class StorefrontTerms extends Model
{
    protected $table = 'storefront_terms';

    public const DUE_RULES = ['on_signing', 'before_event', 'on_the_day', 'after_event', 'on_delivery'];

    protected $fillable = [
        'storefront_id', 'version', 'payment_stages', 'refundable_deposit', 'refund_note', 'cancellation_by_client',
        'cancellation_by_vendor', 'postponement', 'late_delivery', 'delivery_time', 'guest_count', 'overtime', 'house_rules',
    ];

    protected $casts = [
        'payment_stages' => 'array',
        'refundable_deposit' => 'float',
        'cancellation_by_client' => 'array',
        'guest_count' => 'array',
        'overtime' => 'array',
        'house_rules' => 'array',
    ];

    public function storefront(): BelongsTo
    {
        return $this->belongsTo(Storefront::class);
    }

    public function acceptances(): HasMany
    {
        return $this->hasMany(TermsAcceptance::class, 'storefront_terms_id');
    }
}
