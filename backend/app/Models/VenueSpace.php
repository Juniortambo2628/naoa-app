<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * A space at a venue (a garden, a hall): indoor, outdoor or covered, its area,
 * how many it holds per layout (seated, cocktail, theatre, ceremony), its fee,
 * the extras that come with it (compulsory and optional), a floor plan and an
 * optional virtual-tour link.
 */
class VenueSpace extends Model
{
    public const LAYOUTS = ['seated', 'cocktail', 'theatre', 'ceremony'];

    protected $fillable = [
        'storefront_id', 'name', 'setting', 'area_sqm', 'capacity', 'fee', 'mandatory_extras',
        'optional_extras', 'floor_plan_path', 'embed_url', 'order',
    ];

    protected $casts = [
        'capacity' => 'array',
        'fee' => 'float',
        'mandatory_extras' => 'array',
        'optional_extras' => 'array',
    ];

    protected $hidden = ['floor_plan_path'];

    protected $appends = ['floor_plan_url'];

    public function getFloorPlanUrlAttribute(): ?string
    {
        return $this->floor_plan_path ? '/storage/'.$this->floor_plan_path : null;
    }

    /** The most it holds in any layout. */
    public function maxCapacity(): int
    {
        return (int) max([0, ...array_values(array_filter($this->capacity ?? [], 'is_numeric'))]);
    }
}
