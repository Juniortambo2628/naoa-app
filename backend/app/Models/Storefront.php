<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Str;

/**
 * A vendor's or venue's own page on Naoa: the business, what Naoa checked
 * about it, its services and prices, its terms (versioned), how to pay it,
 * its portfolio and, for venues, its spaces, rooms and house rules.
 *
 * Belongs to a vendor account, not to a wedding. A wedding's address-book
 * vendor (`vendors.storefront_id`) points here once it books.
 */
class Storefront extends Model
{
    public const STATUS_DRAFT = 'draft';

    public const STATUS_PUBLISHED = 'published';

    public const STATUS_SUSPENDED = 'suspended';

    /** The onboarding stepper, in order. `venue` is only shown to venues. */
    public const STEPS = ['business', 'verification', 'services', 'terms', 'payments', 'portfolio', 'venue', 'review'];

    public const CATEGORIES = [
        'venue' => 'Venue', 'catering' => 'Catering', 'photography' => 'Photography and video',
        'music' => 'Music and DJ', 'decor' => 'Décor and tents', 'makeup' => 'Hair and make-up',
        'cake' => 'Cake', 'transport' => 'Transport', 'planner' => 'Planning', 'attire' => 'Attire',
        'mc' => 'MC', 'other' => 'Other',
    ];

    public const BUSINESS_TYPES = ['sole_trader', 'partnership', 'company'];

    /** The portfolio needs at least this many photos before the storefront can go live. */
    public const MIN_PHOTOS = 3;

    protected $fillable = [
        'account_id', 'slug', 'status', 'step', 'legal_name', 'trading_name', 'business_type', 'kra_pin',
        'brs_number', 'phone', 'email', 'website', 'county', 'town', 'description', 'complaints_channel',
        'is_venue', 'payment_methods', 'etims', 'etims_checked_at', 'published_at',
        'stk_shortcode', 'stk_shortcode_type', 'stk_passkey', 'stk_status', 'stk_live_at',
    ];

    /** The shortcode's passkey (Level 1) is a secret: encrypted at rest and never sent out. */
    protected $hidden = ['stk_passkey'];

    protected $casts = [
        'is_venue' => 'boolean',
        'payment_methods' => 'array',
        'etims_checked_at' => 'datetime',
        'published_at' => 'datetime',
        'stk_passkey' => 'encrypted',
        'stk_live_at' => 'datetime',
    ];

    public function account(): BelongsTo
    {
        return $this->belongsTo(Account::class);
    }

    public function verifications(): HasMany
    {
        return $this->hasMany(StorefrontVerification::class)->latest('id');
    }

    public function services(): HasMany
    {
        return $this->hasMany(StorefrontService::class)->orderBy('order')->orderBy('id');
    }

    public function terms(): HasMany
    {
        return $this->hasMany(StorefrontTerms::class)->orderByDesc('version');
    }

    /** The newest version of the terms: what a couple accepts today. */
    public function currentTerms(): HasOne
    {
        return $this->hasOne(StorefrontTerms::class)->ofMany('version', 'max');
    }

    public function photos(): HasMany
    {
        return $this->hasMany(StorefrontPhoto::class)->orderBy('order')->orderBy('id');
    }

    public function spaces(): HasMany
    {
        return $this->hasMany(VenueSpace::class)->orderBy('order')->orderBy('id');
    }

    public function roomTypes(): HasMany
    {
        return $this->hasMany(VenueRoomType::class)->orderBy('order')->orderBy('id');
    }

    /** Level 1: whether Naoa may start STK Push payments into this storefront's own shortcode. */
    public function takesStkPush(): bool
    {
        return \Okjt\Kit\Switches\Switches::on('mpesa') && $this->stk_status === 'live' && $this->stk_shortcode && $this->stk_passkey;
    }

    public function displayName(): string
    {
        return $this->trading_name ?: ($this->legal_name ?: 'Unnamed business');
    }

    public static function uniqueSlug(string $name, ?int $ignoreId = null): string
    {
        $base = Str::slug($name) ?: 'vendor';
        $slug = $base;
        for ($i = 2; static::where('slug', $slug)->when($ignoreId, fn ($q) => $q->where('id', '!=', $ignoreId))->exists(); $i++) {
            $slug = "{$base}-{$i}";
        }

        return $slug;
    }

    /**
     * The latest result of each check, worded as exactly what was checked and
     * when ("KRA PIN matched to Amani Decor Ltd, 12 Nov 2026"). Failed and
     * waiting checks are left out of the public badges.
     *
     * @return list<array{check: string, label: string, checked_at: ?string}>
     */
    public function badges(): array
    {
        $latest = $this->verifications->unique('check');
        $badges = [];
        foreach ($latest as $v) {
            if ($v->status !== StorefrontVerification::PASSED) {
                continue;
            }
            $badges[] = ['check' => $v->check, 'label' => $v->badge(), 'checked_at' => $v->checked_at?->toDateString()];
        }
        if ($this->etims === 'self_declared') {
            $badges[] = ['check' => 'etims', 'label' => 'Issues eTIMS invoices (self-declared)', 'checked_at' => null];
        } elseif ($this->etims === 'checked' && $this->etims_checked_at) {
            $badges[] = ['check' => 'etims', 'label' => 'eTIMS invoice checked by Naoa, '.$this->etims_checked_at->format('j M Y'), 'checked_at' => $this->etims_checked_at->toDateString()];
        }

        return $badges;
    }
}
