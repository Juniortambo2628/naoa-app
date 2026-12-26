<?php

namespace App\Models;

use App\Models\Concerns\RecordsRevisions;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A saved invitation or save-the-date design for an event other than the main one. */
class InvitationDesign extends Model
{
    use Concerns\BelongsToWedding;
    use RecordsRevisions;

    protected string $revisionModule = 'design';

    protected $fillable = ['event_id', 'type', 'design', 'template_key'];

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function revisionLabel(): string
    {
        return ($this->event?->name ?? 'Event').' — '.str_replace('_', ' ', $this->type);
    }
}
