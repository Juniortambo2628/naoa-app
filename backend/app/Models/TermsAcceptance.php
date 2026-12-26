<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A couple's answer to a storefront's terms: accepted (with the booking it
 * made) or declined. Keeps the exact wording shown, who answered, when and
 * from where, and the PDF copy sent to both sides.
 */
class TermsAcceptance extends Model
{
    use Concerns\BelongsToWedding;

    protected $fillable = [
        'booking_id', 'storefront_id', 'storefront_terms_id', 'user_id', 'decision', 'terms_snapshot',
        'ip', 'user_agent', 'pdf_path', 'emailed_to', 'emailed_at',
    ];

    protected $casts = [
        'terms_snapshot' => 'array',
        'emailed_to' => 'array',
        'emailed_at' => 'datetime',
    ];

    protected $hidden = ['pdf_path', 'ip', 'user_agent'];

    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class);
    }

    public function terms(): BelongsTo
    {
        return $this->belongsTo(StorefrontTerms::class, 'storefront_terms_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
