<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** One person's up (1) or down (-1) vote on a contribution. */
class ContributionVote extends Model
{
    protected $fillable = ['contribution_id', 'user_id', 'value'];

    protected $casts = ['value' => 'integer'];
}
