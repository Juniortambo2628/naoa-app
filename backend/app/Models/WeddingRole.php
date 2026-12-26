<?php

namespace App\Models;

use App\Models\Concerns\RecordsRevisions;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Someone's part in the wedding: bridal party, MC, lead usher, a family's
 * point of contact, a speech… The person is a guest, so updating the guest
 * once updates the team page and key persons. A role can be for one event
 * (e.g. the MC of the ruracio) or the whole wedding.
 */
class WeddingRole extends Model
{
    use Concerns\BelongsToWedding;
    use RecordsRevisions;

    protected string $revisionModule = 'team';

    /** Groups on the Wedding Team page, in order. */
    public const GROUPS = [
        'party' => 'Bridal party',
        'day' => 'On the day',
        'family' => 'Family, speeches and prayers',
        'committee' => 'Committee',
    ];

    /**
     * Each role: its label, page group, whether it's a key person (on the
     * key-persons sheet), and whether it belongs to a side (bride's / groom's).
     */
    public const ROLES = [
        'bridal_party' => ['label' => 'Bridal party', 'group' => 'party', 'key' => false, 'sided' => true],
        'mc' => ['label' => 'MC', 'group' => 'day', 'key' => true, 'sided' => false],
        'lead_usher' => ['label' => 'Lead usher', 'group' => 'day', 'key' => true, 'sided' => false],
        'usher' => ['label' => 'Usher', 'group' => 'day', 'key' => false, 'sided' => false],
        'transport' => ['label' => 'Transport coordinator', 'group' => 'day', 'key' => true, 'sided' => false],
        'gift_table' => ['label' => 'Gift table', 'group' => 'day', 'key' => true, 'sided' => false],
        'cake_matron' => ['label' => 'Cake matron', 'group' => 'day', 'key' => true, 'sided' => false],
        'family_contact' => ['label' => 'Family point of contact', 'group' => 'family', 'key' => true, 'sided' => true],
        'speech' => ['label' => 'Speech', 'group' => 'family', 'key' => true, 'sided' => true],
        'vote_of_thanks' => ['label' => 'Vote of thanks', 'group' => 'family', 'key' => true, 'sided' => false],
        'prayer' => ['label' => 'Prayer', 'group' => 'family', 'key' => true, 'sided' => false],
        'committee' => ['label' => 'Committee member', 'group' => 'committee', 'key' => false, 'sided' => false],
        'custom' => ['label' => 'Other role', 'group' => 'day', 'key' => true, 'sided' => false],
    ];

    public const SIDES = ['bride', 'groom'];

    protected $fillable = ['guest_id', 'event_id', 'role', 'side', 'title', 'notes', 'order'];

    protected $appends = ['label'];

    public function guest(): BelongsTo
    {
        return $this->belongsTo(Guest::class);
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /** "Maid of honour", "MC", "Bride's family point of contact", "Committee member (Treasurer)". */
    public function getLabelAttribute(): string
    {
        $base = self::ROLES[$this->role]['label'] ?? 'Role';
        if ($this->role === 'custom' || ($this->role === 'bridal_party' && $this->title)) {
            $base = $this->title ?: $base;
        } elseif ($this->title) {
            $base .= " ({$this->title})";
        }
        if ($this->side && in_array($this->role, ['family_contact', 'speech'], true)) {
            $base = ($this->side === 'bride' ? 'Bride’s ' : 'Groom’s ').lcfirst($base);
        }

        return $base;
    }

    /** On the key-persons sheet: key roles, and committee members with a title (chair, treasurer). */
    public function isKey(): bool
    {
        return (self::ROLES[$this->role]['key'] ?? false) || ($this->role === 'committee' && $this->title);
    }
}
