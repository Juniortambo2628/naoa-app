<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Something that doesn't agree between documents (an invoice and its
 * contract, a DJ's hours and the venue's rules, a schedule that doesn't add
 * up), shown for a person to check. Naoa never resolves these itself.
 */
class Conflict extends Model
{
    use Concerns\BelongsToWedding;

    protected $fillable = ['key', 'kind', 'title', 'message', 'sources', 'budget_item_id', 'event_id', 'status'];

    protected $casts = ['sources' => 'array'];
}
