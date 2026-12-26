<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * A note someone added to the traditions guide: about one step of a
 * community's customs, the community as a whole, or a community the guide
 * doesn't cover yet (`community_name`). Shown beside Naoa's own text, never
 * in it, with its votes so readers can judge how far to trust it.
 */
class Contribution extends Model
{
    use SoftDeletes;

    public const KINDS = ['addition', 'correction', 'new_stage', 'new_community'];

    public const STATUS_VISIBLE = 'visible';

    public const STATUS_HIDDEN = 'hidden';

    /** Reviewed by Naoa and worth folding into the guide. */
    public const STATUS_PROMOTED = 'promoted';

    public const FLAG_REASONS = ['inaccurate', 'offensive', 'sacred_or_private', 'personal_information', 'spam', 'other'];

    /** Flags from different people that hide a contribution until it's reviewed. */
    public const AUTO_HIDE_FLAGS = 3;

    protected $fillable = [
        'user_id', 'tradition_slug', 'community_name', 'stage_key', 'kind', 'body', 'source_url',
        'display_name', 'status', 'moderated_by', 'moderated_at', 'moderation_note',
    ];

    protected $casts = [
        'upvotes' => 'integer',
        'downvotes' => 'integer',
        'flags_count' => 'integer',
        'moderated_at' => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function votes(): HasMany
    {
        return $this->hasMany(ContributionVote::class);
    }

    public function flags(): HasMany
    {
        return $this->hasMany(ContributionFlag::class);
    }

    /** What readers see: visible and promoted. */
    public function scopePublished(Builder $query): Builder
    {
        return $query->whereIn('status', [self::STATUS_VISIBLE, self::STATUS_PROMOTED]);
    }

    /**
     * Lower bound of the Wilson score interval (95%) for the share of
     * up-votes: how sure we can be that readers find it right. Few votes
     * rank low until more people agree — 2 up / 0 down ranks below 40 / 5.
     */
    public function score(): float
    {
        $n = $this->upvotes + $this->downvotes;
        if ($n === 0) {
            return 0.0;
        }
        $z = 1.96;
        $p = $this->upvotes / $n;

        return ($p + $z * $z / (2 * $n) - $z * sqrt(($p * (1 - $p) + $z * $z / (4 * $n)) / $n)) / (1 + $z * $z / $n);
    }

    /** Recount the cached votes and flags from their rows. */
    public function recount(): void
    {
        $this->forceFill([
            'upvotes' => $this->votes()->where('value', 1)->count(),
            'downvotes' => $this->votes()->where('value', -1)->count(),
            'flags_count' => $this->flags()->count(),
        ])->save();
    }

    /** Short label for the audit log. */
    public function label(): string
    {
        $where = $this->stage_key ?? $this->tradition_slug ?? $this->community_name;

        return "#{$this->id} ({$where}): ".mb_strimwidth($this->body, 0, 60, '…');
    }
}
