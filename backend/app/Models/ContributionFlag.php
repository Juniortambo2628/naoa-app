<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** One person's report that a contribution needs a moderator's look. */
class ContributionFlag extends Model
{
    protected $fillable = ['contribution_id', 'user_id', 'reason', 'note'];
}
