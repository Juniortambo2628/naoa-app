<?php

namespace App\Models;

use App\Models\Concerns\RecordsRevisions;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ScheduleItem extends Model
{
    use Concerns\BelongsToWedding;
    use HasFactory, RecordsRevisions;

    protected string $revisionModule = 'schedule';

    protected $fillable = [
        'event_id',
        'title',
        'start_time',
        'end_time',
        'description',
        'location',
        'type',
        'status',
        'order',
        'kind',
        'wedding_role_id',
        'vendor_id',
    ];

    /**
     * Run-sheet kinds. Programme slots are the guests' programme (on the
     * wedding website); the others are for the team only.
     */
    public const KINDS = ['programme', 'setup', 'breakdown', 'behind_scenes'];

    protected $casts = [
        'start_time' => 'datetime:H:i',
        'end_time' => 'datetime:H:i',
    ];

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function owner(): BelongsTo
    {
        return $this->belongsTo(WeddingRole::class, 'wedding_role_id');
    }

    public function vendor(): BelongsTo
    {
        return $this->belongsTo(Vendor::class);
    }

    public function scopeProgramme($query)
    {
        return $query->where('kind', 'programme');
    }

    /** "HH:MM" of a time column, or null. */
    public function hhmm(string $column): ?string
    {
        return $this->{$column} ? $this->{$column}->format('H:i') : null;
    }

    public function liveUpdates(): HasMany
    {
        return $this->hasMany(LiveUpdate::class)->latest();
    }
}
