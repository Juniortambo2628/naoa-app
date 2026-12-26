<?php

namespace App\Models;

use App\Models\Concerns\RecordsRevisions;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Table extends Model
{
    use Concerns\BelongsToWedding;
    use HasFactory, RecordsRevisions;

    protected string $revisionModule = 'seating';

    protected $fillable = [
        'name', 'capacity', 'x', 'y', 'width', 'height', 'type', 'event_id',
    ];

    /** The main event's tables have no event_id; their guests are seated on guests.table_id. */
    public function guests()
    {
        return $this->hasMany(Guest::class);
    }

    /** Guests seated at a table of another event (event_guest.table_id). */
    public function seatedGuests()
    {
        return $this->belongsToMany(Guest::class, 'event_guest', 'table_id', 'guest_id');
    }

    public function event()
    {
        return $this->belongsTo(Event::class);
    }
}
