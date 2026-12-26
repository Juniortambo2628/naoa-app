<?php

namespace App\Models;

use App\Models\Concerns\RecordsRevisions;
use App\Tenancy\CurrentWedding;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * One event of a wedding: the wedding day itself (the main event) or one of
 * the ceremonies around it, often a step of a community's tradition.
 *
 * The main event keeps the storage the app always had: its RSVP, table and
 * check-in live on `guests`, its invitations have no event_id, its designs
 * are the invitation_theme / save_the_date_theme Settings and its tables
 * have no event_id. Every other event keeps them on `event_guest`,
 * `invitations.event_id`, `invitation_designs` and `tables.event_id`.
 */
class Event extends Model
{
    use Concerns\BelongsToWedding;
    use HasFactory, RecordsRevisions;

    protected string $revisionModule = 'schedule';

    public const VISIBILITY_PUBLIC = 'public';

    public const VISIBILITY_INVITED = 'invited_only';

    public const HOSTED_AT = ['bride_home', 'groom_home', 'venue', 'other'];

    public const DESIGN_TYPES = ['invitation', 'save_the_date'];

    /** The main event's designs, kept in Settings. */
    public const MAIN_DESIGN_SETTINGS = ['invitation' => 'invitation_theme', 'save_the_date' => 'save_the_date_theme'];

    protected $fillable = [
        'name',
        'event_date',
        'event_time',
        'venue',
        'description',
        'is_main',
        'sequence',
        'tradition_slug',
        'stage_key',
        'hosted_at',
        'visibility',
        'dress_code',
        'bring',
    ];

    protected $casts = [
        'event_date' => 'date',
        'event_time' => 'datetime:H:i',
        'is_main' => 'boolean',
        'sequence' => 'integer',
        'bring' => 'array',
    ];

    /**
     * The main event of a wedding (the current one by default), made when
     * the wedding has none yet.
     */
    public static function main(?int $weddingId = null): self
    {
        $weddingId ??= CurrentWedding::id();
        $main = static::withoutGlobalScope('wedding')->where('wedding_id', $weddingId)->where('is_main', true)->first();
        if ($main) {
            return $main;
        }

        // Made for the couple, not by them: saved quietly, so no version-history entry.
        $wedding = $weddingId === CurrentWedding::id() ? CurrentWedding::get() : Wedding::find($weddingId);
        $main = new static([
            'name' => 'Wedding day',
            'event_date' => $wedding?->event_date ?? now()->toDateString(),
            'is_main' => true,
            'visibility' => self::VISIBILITY_PUBLIC,
        ]);
        $main->wedding_id = $weddingId;
        $main->saveQuietly();

        return $main;
    }

    /**
     * Get the schedule items for this event.
     */
    public function scheduleItems(): HasMany
    {
        return $this->hasMany(ScheduleItem::class)->orderBy('order');
    }

    /** Invitation rows for this event: who is invited and, off the main event, their answers. */
    public function eventGuests(): HasMany
    {
        return $this->hasMany(EventGuest::class);
    }

    public function guests(): BelongsToMany
    {
        return $this->belongsToMany(Guest::class, 'event_guest')->withPivot('role')->withTimestamps();
    }

    public function designs(): HasMany
    {
        return $this->hasMany(InvitationDesign::class);
    }

    public function isPublic(): bool
    {
        return $this->is_main || $this->visibility === self::VISIBILITY_PUBLIC;
    }

    /** The saved design of one type (JSON text, as the designer saves it), or null. */
    public function design(string $type): ?string
    {
        if ($this->is_main) {
            return Setting::getValue(self::MAIN_DESIGN_SETTINGS[$type]);
        }

        return $this->designs()->where('type', $type)->value('design');
    }

    public function saveDesign(string $type, string $design, ?string $templateKey = null): void
    {
        if ($this->is_main) {
            Setting::updateOrCreate(['key' => self::MAIN_DESIGN_SETTINGS[$type]], ['value' => $design]);

            return;
        }

        $this->designs()->updateOrCreate(['type' => $type], ['design' => $design, 'template_key' => $templateKey]);
    }

    /**
     * Invite $guests and their plus-ones (who come along to every event their
     * guest is invited to), skipping anyone already invited. Checks the
     * event's guest limit for everyone added.
     *
     * @param  \Illuminate\Support\Collection<int, Guest>  $guests
     * @return int how many were added
     */
    public function invite(\Illuminate\Support\Collection $guests, ?string $role = null, ?string $invitedVia = null): int
    {
        $guests->loadMissing('plusOnes');
        $everyone = $guests->merge($guests->flatMap->plusOnes)->unique('id');
        $already = $this->eventGuests()->whereIn('guest_id', $everyone->pluck('id'))->pluck('guest_id')->all();
        $new = $everyone->reject(fn (Guest $g) => in_array($g->id, $already, true));

        \App\Support\GuestLimit::ensureCanAdd($new->count(), $this);

        \Illuminate\Support\Facades\DB::transaction(function () use ($new, $guests, $role, $invitedVia) {
            foreach ($new as $guest) {
                $isInvitee = $guests->contains('id', $guest->id);
                $guest->eventGuests()->create([
                    'event_id' => $this->id,
                    'role' => $isInvitee ? $role : null,
                    'invited_via' => $invitedVia,
                    'plus_ones_allowed' => $isInvitee ? (int) $guest->plus_ones_allowed : 0,
                ]);
            }
        });

        return $new->count();
    }

    /**
     * How many guests this event's answers say: invited, confirmed, declined,
     * pending and checked in (people, plus-ones included, as on the guest list).
     *
     * @return array{invited: int, confirmed: int, declined: int, pending: int, checked_in: int}
     */
    public function counts(): array
    {
        $invited = Guest::invitedTo($this);
        $by = fn (string $status) => (clone $invited)->withStatusFor($this, $status)->count();

        return [
            'invited' => (clone $invited)->count(),
            'confirmed' => $by('confirmed'),
            'declined' => $by('declined'),
            'pending' => $by('pending'),
            'checked_in' => (clone $invited)->checkedInFor($this)->count(),
        ];
    }
}
