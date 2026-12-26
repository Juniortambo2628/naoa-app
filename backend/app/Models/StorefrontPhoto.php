<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** A portfolio photo on a storefront. */
class StorefrontPhoto extends Model
{
    protected $fillable = ['storefront_id', 'path', 'caption', 'order'];

    protected $hidden = ['path'];

    protected $appends = ['url'];

    public function getUrlAttribute(): string
    {
        return '/storage/'.$this->path;
    }
}
