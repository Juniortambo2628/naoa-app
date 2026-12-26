<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** A picture Naoa staff uploaded for the public site, kept as a large and a small WebP. */
class SiteMedia extends Model
{
    protected $table = 'site_media';

    protected $fillable = ['path', 'small_path', 'alt', 'width', 'height', 'uploaded_by'];

    /** How placements refer to it, beside the built-in photo keys. */
    public function ref(): string
    {
        return 'upload-'.$this->id;
    }

    public function toPublic(): array
    {
        return [
            'ref' => $this->ref(),
            'url' => '/storage/'.$this->path,
            'small_url' => '/storage/'.$this->small_path,
            'alt' => $this->alt,
            'width' => $this->width,
            'height' => $this->height,
        ];
    }
}
