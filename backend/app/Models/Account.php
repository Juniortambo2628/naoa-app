<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Okjt\Kit\Accounts\HasTeam;

/**
 * A Naoa customer: a couple, a planning business with several weddings, or
 * a vendor or venue with a storefront.
 * Its owners and staff (members, staff, shareWithTeam) are the OKJT kit's.
 */
class Account extends Model
{
    use HasFactory, HasTeam;

    public const TYPE_COUPLE = 'couple';

    public const TYPE_PLANNER = 'planner';

    /** A vendor or venue running a storefront (Phase 6); has no weddings of its own. */
    public const TYPE_VENDOR = 'vendor';

    protected $fillable = ['name', 'type', 'plan', 'plan_expires_at'];

    protected function casts(): array
    {
        return ['plan_expires_at' => 'datetime'];
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function storefront(): \Illuminate\Database\Eloquent\Relations\HasOne
    {
        return $this->hasOne(Storefront::class);
    }

    public function weddings(): HasMany
    {
        return $this->hasMany(Wedding::class);
    }
}
