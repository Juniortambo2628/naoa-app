<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** A kind of room a venue lets: how many, and the rate per night for each meal plan (RO, BB, HB, FB). */
class VenueRoomType extends Model
{
    public const MEAL_PLANS = ['RO', 'BB', 'HB', 'FB'];

    protected $fillable = ['storefront_id', 'name', 'count', 'rates', 'order'];

    protected $casts = ['rates' => 'array'];
}
