<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * What Naoa read from a document (fields), the sums it checked (checks) and
 * what it proposes to link the document to (matches), for a person to review.
 */
class DocumentExtraction extends Model
{
    use Concerns\BelongsToWedding;

    protected $fillable = ['document_id', 'fields', 'checks', 'matches', 'reader'];

    protected $casts = [
        'fields' => 'array',
        'checks' => 'array',
        'matches' => 'array',
    ];

    public function document(): BelongsTo
    {
        return $this->belongsTo(Document::class);
    }
}
