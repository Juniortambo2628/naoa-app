<?php

namespace App\Exports;

use App\Models\Event;
use App\Models\Guest;
use Maatwebsite\Excel\Concerns\FromCollection;
use Maatwebsite\Excel\Concerns\WithHeadings;
use Maatwebsite\Excel\Concerns\WithMapping;

/**
 * The guest list on one sheet: the wedding day's answers as before, then a
 * column per other event with the guest's answer there ("—" when not invited).
 */
class GuestsExport implements FromCollection, WithHeadings, WithMapping
{
    /** @var \Illuminate\Support\Collection<int, Event> */
    private $otherEvents;

    public function __construct()
    {
        $this->otherEvents = Event::where('is_main', false)->orderBy('event_date')->orderBy('sequence')->get();
    }

    /**
     * @return \Illuminate\Support\Collection
     */
    public function collection()
    {
        return Guest::with(['table', 'parentGuest', 'eventGuests'])->get();
    }

    public function headings(): array
    {
        return [
            'ID',
            'Name',
            'Email',
            'Phone',
            'Group',
            'RSVP Status',
            'Is Plus One',
            'Primary Guest',
            'Dietary Notes',
            'RSVP Message',
            'Table',
            'Checked In',
            'Song Request',
            ...$this->otherEvents->map(fn (Event $e) => $e->name)->all(),
        ];
    }

    /**
     * @param  \App\Models\Guest  $guest
     */
    public function map($guest): array
    {
        return [
            $guest->id,
            $guest->name,
            $guest->email,
            $guest->phone,
            $guest->group,
            $guest->rsvp_status,
            $guest->parent_guest_id ? 'Yes' : 'No',
            $guest->parentGuest?->name ?? 'N/A',
            $guest->dietary_notes,
            $guest->rsvp_message,
            $guest->table?->name ?? 'Unassigned',
            $guest->checked_in_at ? 'Yes' : 'No',
            $guest->song_request ?? '',
            ...$this->otherEvents->map(function (Event $e) use ($guest) {
                $row = $guest->eventGuests->firstWhere('event_id', $e->id);

                return $row ? $row->rsvp_status : '—';
            })->all(),
        ];
    }
}
