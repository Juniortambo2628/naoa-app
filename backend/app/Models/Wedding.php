<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Support\Str;
use Okjt\Kit\Workspace\Workspace;

/** One wedding: its guest site lives at /w/{slug}, its data is scoped to it. */
class Wedding extends Model implements Workspace
{
    use HasFactory;

    public const STATUS_ACTIVE = 'active';

    public const STATUS_SUSPENDED = 'suspended';

    public const STATUS_ARCHIVED = 'archived';

    /** Web addresses a wedding can't take (they read as Naoa's own). */
    public const RESERVED_SLUGS = ['admin', 'api', 'app', 'naoa', 'new', 'sign-in', 'sign-up', 'support', 'help', 'weddings', 'www'];

    protected $fillable = ['account_id', 'name', 'slug', 'event_date', 'status', 'published_at', 'event_type'];

    /** Event types people can start now (config/naoa.php › event_types). */
    protected static function booted(): void
    {
        // Payment stages and contract deadlines set relative to the wedding day move with it.
        static::updated(function (self $wedding) {
            if ($wedding->wasChanged('event_date')) {
                app(\App\Services\Documents\ScheduleSync::class)->reschedule($wedding);
            }
        });
    }

    public static function enabledEventTypes(): array
    {
        return array_keys(array_filter(config('naoa.event_types', ['wedding' => ['enabled' => true]]), fn ($t) => $t['enabled'] ?? false));
    }

    protected function casts(): array
    {
        return [
            'event_date' => 'date', 'published_at' => 'datetime', 'retention_warned_at' => 'datetime',
            'guest_data_purged_at' => 'datetime', 'financial_purged_at' => 'datetime',
        ];
    }

    public function isPublished(): bool
    {
        return $this->published_at !== null;
    }

    /** How the dashboard and the wedding list describe a wedding. */
    public function summary(?string $role = null): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'event_date' => $this->event_date?->toDateString(),
            'status' => $this->status,
            'event_type' => $this->event_type ?? 'wedding',
            'published' => $this->isPublished(),
            'url' => $this->url(),
        ] + ($role ? ['role' => $role] : []);
    }

    public function account(): BelongsTo
    {
        return $this->belongsTo(Account::class);
    }

    /** People with access to this wedding, with their role in it. */
    public function members(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'wedding_user')->withPivot('role')->withTimestamps();
    }

    public function ownerCount(): int
    {
        return $this->members()->wherePivot('role', User::ROLE_OWNER)->count();
    }

    /** The wedding's guest site; its dashboard is under /admin. */
    public function url(): string
    {
        return rtrim(config('app.frontend_url') ?: config('app.url'), '/').'/w/'.$this->slug;
    }

    public function isActive(): bool
    {
        return $this->status === self::STATUS_ACTIVE;
    }

    /** A URL-safe slug from $name that no other wedding uses. */
    public static function uniqueSlug(string $name, ?int $ignoreId = null): string
    {
        $base = Str::limit(Str::slug($name) ?: 'wedding', 60, '');
        if (in_array($base, self::RESERVED_SLUGS, true)) {
            $base .= '-wedding';
        }
        $slug = $base;
        for ($i = 2; static::where('slug', $slug)->when($ignoreId, fn ($q) => $q->whereKeyNot($ignoreId))->exists(); $i++) {
            $slug = "{$base}-{$i}";
        }

        return $slug;
    }

    /** Find by slug, or by numeric id. */
    public static function findByKey(?string $key): ?self
    {
        if (! $key) {
            return null;
        }

        return static::where('slug', $key)->first() ?? (ctype_digit($key) ? static::find((int) $key) : null);
    }
}
