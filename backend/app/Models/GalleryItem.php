<?php

namespace App\Models;

use App\Models\Concerns\RecordsRevisions;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

/**
 * A photo in the wedding's gallery: the couple's own, or a guest's upload.
 * Guest uploads carry the uploader's confirmation that the people shown are
 * happy for it to be shared (`consent_at`); photos showing children stay
 * hidden until the couple approves them; a removal request hides a photo at
 * once (`hidden_reason`). Uploaders keep their copyright; Naoa only hosts
 * the photo, and guest photos are never used in Naoa's marketing (plan §4.10).
 */
class GalleryItem extends Model
{
    public const AWAITING_APPROVAL = 'awaiting_approval';

    public const REMOVAL_REQUESTED = 'removal_requested';

    /** What only the wedding's team is told about a photo: nobody else learns who sent it or which ones show children. */
    public const TEAM_ONLY = ['uploaded_by', 'shows_children', 'consent_at', 'hidden_reason', 'approved_at'];

    use Concerns\BelongsToWedding;
    use HasFactory, RecordsRevisions;

    protected string $revisionModule = 'gallery';

    protected $fillable = [
        'image_url',
        'caption',
        'order',
        'is_visible',
        'object_position',
        'uploaded_by',
        'is_guest_upload',
        'shows_children',
        'consent_at',
        'hidden_reason',
        'approved_at',
    ];

    protected $casts = [
        'is_visible' => 'boolean',
        'is_guest_upload' => 'boolean',
        'shows_children' => 'boolean',
        'consent_at' => 'datetime',
        'approved_at' => 'datetime',
        'order' => 'integer',
    ];

    /** A photo someone asked to have removed stays hidden until that is settled, however it's saved (Version history included). */
    protected static function booted(): void
    {
        static::saving(function (self $photo) {
            if ($photo->exists && $photo->is_visible && $photo->removalRequests()->where('status', PhotoRemovalRequest::OPEN)->exists()) {
                $photo->fill(['is_visible' => false, 'hidden_reason' => self::REMOVAL_REQUESTED]);
            }
        });
    }

    /**
     * Take-down: the photo, a guest's file and its version history (so it
     * can't be brought back), settling every open request about it.
     */
    public function removeForGood(?int $by = null, ?string $outcome = null): void
    {
        $this->removalRequests()->where('status', PhotoRemovalRequest::OPEN)
            ->update(['status' => PhotoRemovalRequest::REMOVED, 'resolved_at' => now(), 'resolved_by' => $by, 'outcome' => $outcome]);
        if ($this->is_guest_upload && str_starts_with((string) $this->image_url, '/storage/')) {
            Storage::disk('public')->delete(substr($this->image_url, strlen('/storage/')));
        }
        $this->delete();
        Revision::where('subject_type', $this->getMorphClass())->where('subject_id', $this->id)->delete();
    }

    public function removalRequests(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(PhotoRemovalRequest::class);
    }
}
