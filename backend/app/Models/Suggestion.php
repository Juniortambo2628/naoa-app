<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Something Naoa suggests because of what happened in the plan (the bridal
 * party was added, a contract was confirmed…): a short explanation and the
 * to-dos it would add. Automatic ones are applied straight away; the others
 * wait for someone to accept or dismiss them. One per rule and subject, so a
 * dismissed suggestion doesn't come back.
 */
class Suggestion extends Model
{
    use Concerns\BelongsToWedding;

    protected $fillable = ['rule', 'subject_key', 'title', 'detail', 'tasks', 'automatic', 'status', 'decided_by', 'decided_at'];

    protected $casts = [
        'tasks' => 'array',
        'automatic' => 'boolean',
        'decided_at' => 'datetime',
    ];
}
