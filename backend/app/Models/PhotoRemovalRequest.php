<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * "Remove this photo of me / my child" (plan §4.10): the photo is hidden the
 * moment it's asked, and the couple removes it or puts it back (with a
 * reason) within 14 days. If nobody acts, the daily retention run removes
 * the photo at the deadline.
 */
class PhotoRemovalRequest extends Model
{
    use Concerns\BelongsToWedding;

    public const OPEN = 'open';

    public const REMOVED = 'removed';

    public const KEPT = 'kept';

    /** What stays of a request once the person's details go: that it was asked and how it ended. */
    public const FORGOTTEN = ['name' => 'Someone', 'contact' => null, 'reason' => null, 'outcome' => null];

    protected $fillable = ['gallery_item_id', 'name', 'contact', 'relation', 'reason', 'status', 'due_at', 'resolved_at', 'resolved_by', 'outcome'];

    protected $attributes = ['status' => self::OPEN];

    protected $casts = ['due_at' => 'datetime', 'resolved_at' => 'datetime'];

    public function photo(): BelongsTo
    {
        return $this->belongsTo(GalleryItem::class, 'gallery_item_id');
    }
}
