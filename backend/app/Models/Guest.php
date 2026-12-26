<?php

namespace App\Models;

use App\Models\Concerns\RecordsRevisions;
use App\Support\GuestLimit;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Str;

class Guest extends Model
{
    use Concerns\BelongsToWedding;
    use HasFactory, Notifiable, RecordsRevisions, SoftDeletes;

    protected $fillable = [
        'name',
        'email',
        'phone',
        'group',
        'plus_ones_allowed',
        'unique_code',
        'table_id',
        'song_request',
        'qr_code',
        'checked_in_at',
        'rsvp_status',
        'rsvp_message',
        'dietary_notes',
        'parent_guest_id',
        'save_the_date_method',
        'invitation_via',
        'location_zone',
        'location_lat',
        'location_lng',
        'location_updated_at',
    ];

    /** The guest's own, for one reminder (App\Support\RsvpReminder): never given out, nor kept in the history. */
    protected $hidden = ['reminder_via', 'reminder_contact', 'reminder_agreed_at', 'reminder_sent_at'];

    protected $casts = [
        'reminder_contact' => 'encrypted',
        'reminder_agreed_at' => 'datetime',
        'reminder_sent_at' => 'datetime',
        'checked_in_at' => 'datetime',
        'location_updated_at' => 'datetime',
        'location_lat' => 'float',
        'location_lng' => 'float',
    ];

    /** RSVP answers belong to the RSVPs module, table moves to the seating chart. */
    public function revisionModule(array $changed = []): string
    {
        if ($changed && ! array_diff($changed, ['table_id'])) {
            return 'seating';
        }
        if (array_intersect($changed, ['rsvp_status', 'rsvp_message', 'dietary_notes', 'song_request'])) {
            return 'rsvps';
        }

        return 'guests';
    }

    /** Live location pings and check-in QR refreshes aren't edits worth a version. */
    public function revisionIgnored(): array
    {
        return ['location_zone', 'location_lat', 'location_lng', 'location_updated_at', 'qr_code', 'reminder_via', 'reminder_contact', 'reminder_agreed_at', 'reminder_sent_at'];
    }

    /** Acronym groups kept upper-case; everything else is Title Case. */
    private const GROUP_ACRONYMS = ['VIP', 'VVIP', 'MC'];

    /**
     * One spelling per group, so "family", " Family " and "FAMILY" are counted
     * together everywhere (lists, filters, analytics).
     */
    public static function normalizeGroup(?string $group): ?string
    {
        $group = trim(preg_replace('/\s+/', ' ', (string) $group));
        if ($group === '') {
            return null;
        }
        $upper = mb_strtoupper($group);
        if (in_array($upper, self::GROUP_ACRONYMS, true)) {
            return $upper;
        }
        // Single-case input ("family", "FAMILY") is re-cased; deliberate mixed
        // case ("McKenzie's") is kept apart from capitalising each word.
        $words = explode(' ', $group === $upper || $group === mb_strtolower($group) ? mb_strtolower($group) : $group);

        return implode(' ', array_map(fn ($w) => mb_strtoupper(mb_substr($w, 0, 1)).mb_substr($w, 1), $words));
    }

    protected function group(): \Illuminate\Database\Eloquent\Casts\Attribute
    {
        return \Illuminate\Database\Eloquent\Casts\Attribute::make(
            set: fn (?string $value) => self::normalizeGroup($value),
        );
    }

    // --- Query Scopes ---

    public function scopeConfirmed(Builder $query): Builder
    {
        return $query->where('rsvp_status', 'confirmed');
    }

    public function scopePending(Builder $query): Builder
    {
        return $query->where('rsvp_status', 'pending');
    }

    public function scopeDeclined(Builder $query): Builder
    {
        return $query->where('rsvp_status', 'declined');
    }

    public function scopePrimary(Builder $query): Builder
    {
        return $query->whereNull('parent_guest_id');
    }

    public function scopeCheckedIn(Builder $query): Builder
    {
        return $query->whereNotNull('checked_in_at');
    }

    /** Guests invited to $event. */
    public function scopeInvitedTo(Builder $query, Event $event): Builder
    {
        return $query->whereHas('eventGuests', fn (Builder $q) => $q->where('event_id', $event->id));
    }

    /** Guests whose answer for $event is $status (the main event's answers are on guests). */
    public function scopeWithStatusFor(Builder $query, Event $event, string $status): Builder
    {
        if ($event->is_main) {
            return $query->where('guests.rsvp_status', $status);
        }

        return $query->whereHas('eventGuests', fn (Builder $q) => $q->where('event_id', $event->id)->where('rsvp_status', $status));
    }

    public function scopeCheckedInFor(Builder $query, Event $event): Builder
    {
        if ($event->is_main) {
            return $query->whereNotNull('guests.checked_in_at');
        }

        return $query->whereHas('eventGuests', fn (Builder $q) => $q->where('event_id', $event->id)->whereNotNull('checked_in_at'));
    }

    // --- Relationships ---

    public function parentGuest(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(Guest::class, 'parent_guest_id');
    }

    public function plusOnes(): HasMany
    {
        return $this->hasMany(Guest::class, 'parent_guest_id');
    }

    public function table(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(Table::class);
    }

    /** The main event's invitation (invitations to other events carry an event_id). */
    public function invitation(): HasOne
    {
        return $this->hasOne(Invitation::class)->whereNull('event_id');
    }

    public function invitations(): HasMany
    {
        return $this->hasMany(Invitation::class);
    }

    public function eventGuests(): HasMany
    {
        return $this->hasMany(EventGuest::class);
    }

    public function events(): BelongsToMany
    {
        return $this->belongsToMany(Event::class, 'event_guest')->withPivot('role')->withTimestamps();
    }

    public function giftClaims(): HasMany
    {
        return $this->hasMany(GiftClaim::class);
    }

    public function travelDetail(): HasOne
    {
        return $this->hasOne(GuestTravelDetail::class);
    }

    // --- Helper Methods ---

    public function hasResponded(): bool
    {
        return $this->rsvp_status !== 'pending';
    }

    public function isAttending(): bool
    {
        return $this->rsvp_status === 'confirmed';
    }

    public function createPendingInvitation(?Event $event = null): Invitation
    {
        if (! $event || $event->is_main) {
            return $this->invitation ?? Invitation::create([
                'guest_id' => $this->id,
                'status' => 'pending',
                'token' => Str::random(32),
            ]);
        }

        return $this->invitationFor($event) ?? Invitation::create([
            'guest_id' => $this->id,
            'event_id' => $event->id,
            'status' => 'pending',
        ]);
    }

    public function invitationFor(Event $event): ?Invitation
    {
        return $event->is_main ? $this->invitation : $this->invitations()->where('event_id', $event->id)->first();
    }

    public function isInvitedTo(Event $event): bool
    {
        return $this->eventGuests()->where('event_id', $event->id)->exists();
    }

    /**
     * This guest's place at $event, or null when not invited: the answer,
     * plus-ones, channel, table and check-in, from wherever the event keeps them.
     *
     * @return array{event_id: int, role: ?string, rsvp_status: string, rsvp_message: ?string, plus_ones_allowed: int, invited_via: ?string, table_id: ?int, checked_in_at: mixed}|null
     */
    public function attendanceFor(Event $event, ?EventGuest $row = null): ?array
    {
        $row ??= $this->eventGuests()->where('event_id', $event->id)->first();
        if (! $row) {
            return null;
        }
        $source = $event->is_main ? $this : $row;

        return [
            'event_id' => $event->id,
            'role' => $row->role,
            'rsvp_status' => $source->rsvp_status ?? 'pending',
            'rsvp_message' => $source->rsvp_message,
            'plus_ones_allowed' => (int) $source->plus_ones_allowed,
            'invited_via' => $event->is_main ? $this->invitation_via : $row->invited_via,
            'table_id' => $source->table_id,
            'checked_in_at' => $source->checked_in_at,
        ];
    }

    /**
     * Change this guest's answer, plus-ones, channel, table or check-in for
     * $event (role is per event, always on event_guest).
     */
    public function updateAttendanceFor(Event $event, array $data): void
    {
        $row = $this->eventGuests()->where('event_id', $event->id)->firstOrFail();
        if (array_key_exists('role', $data)) {
            $row->update(['role' => $data['role']]);
        }

        $fields = array_intersect_key($data, array_flip(['rsvp_status', 'rsvp_message', 'plus_ones_allowed', 'invited_via', 'table_id', 'checked_in_at']));
        if (! $fields) {
            return;
        }
        if ($event->is_main) {
            if (array_key_exists('invited_via', $fields)) {
                $fields['invitation_via'] = $fields['invited_via'];
                unset($fields['invited_via']);
            }
            $this->update($fields);

            return;
        }
        if (isset($fields['rsvp_status'])) {
            $fields['responded_at'] = $fields['rsvp_status'] === 'pending' ? null : now();
        }
        $row->update($fields);
    }

    /**
     * Invite this guest to $event (no-op when already invited). Counts
     * towards that event's guest limit.
     */
    public function inviteTo(Event $event, array $attributes = []): EventGuest
    {
        $existing = $this->eventGuests()->where('event_id', $event->id)->first();
        if ($existing) {
            return $existing;
        }
        GuestLimit::ensureCanAdd(1, $event);

        return $this->eventGuests()->create(['event_id' => $event->id] + $attributes);
    }

    // --- Boot ---

    protected static function boot()
    {
        parent::boot();

        static::creating(function ($guest) {
            // Invited guests count towards the plan; plus-ones come free with them.
            if (! $guest->parent_guest_id) {
                \App\Billing\Limits::ensure('guests');
            }
            if (empty($guest->unique_code)) {
                $guest->unique_code = self::generateUniqueCode();
            }

            // Backstop for the guest limit: no code path can add a guest past it.
            // A new guest is invited to the main event, so that is the one checked.
            GuestLimit::ensureCanAdd(1);
        });

        // Every guest is invited to the main event; a plus-one also to the
        // other events their guest is invited to.
        static::created(function (Guest $guest) {
            $main = Event::main($guest->wedding_id);
            $guest->eventGuests()->create(['event_id' => $main->id, 'wedding_id' => $guest->wedding_id]);

            if ($guest->parent_guest_id) {
                EventGuest::where('guest_id', $guest->parent_guest_id)->where('event_id', '!=', $main->id)->get()
                    ->each(fn (EventGuest $row) => $guest->eventGuests()->firstOrCreate(['event_id' => $row->event_id], ['wedding_id' => $guest->wedding_id]));
            }
        });

        static::restoring(fn () => GuestLimit::ensureCanAdd(1));
    }

    public static function generateUniqueCode(): string
    {
        do {
            $code = strtoupper(Str::random(8));
        } while (self::where('unique_code', $code)->exists());

        return $code;
    }
}
