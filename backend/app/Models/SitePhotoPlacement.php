<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** The pictures one place on the public site shows, in order, instead of its default. */
class SitePhotoPlacement extends Model
{
    protected $fillable = ['key', 'images', 'updated_by'];

    protected function casts(): array
    {
        return ['images' => 'array'];
    }
}
