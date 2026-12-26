<?php

namespace App\Services\Privacy;

use App\Models\Guest;
use App\Models\PhotoRemovalRequest;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * Removes guests' personal data while keeping the wedding's records whole:
 * a guest row stays (so seating, RSVP counts, rooms and the run-sheet still
 * add up) but becomes "Guest 123" with no contact details, messages, dietary
 * notes or location. Travel details and ticket files go. Things that carry a
 * guest's name elsewhere (guestbook, song requests, gift claims, enquiries,
 * the photos they shared, requests to take a photo down, notes on team roles and stays) are cleared too, and so is the change
 * history and notifications that copied the old values.
 *
 * Writes go straight to the database so no new history is recorded.
 */
class GuestEraser
{
    /** Records that carry guests' personal data; their change history holds copies of it. */
    private const PERSONAL_SUBJECTS = [
        \App\Models\Guest::class, \App\Models\GuestTravelDetail::class, \App\Models\GuestbookEntry::class,
        \App\Models\SongRequest::class, \App\Models\GiftClaim::class,
        \App\Models\WeddingRole::class, \App\Models\GuestStay::class, \App\Models\GalleryItem::class,
    ];

    /** Every guest of one wedding (retention). Returns how many guests were anonymised. */
    public function eraseWedding(int $weddingId): int
    {
        return DB::transaction(function () use ($weddingId) {
            $ids = DB::table('guests')->where('wedding_id', $weddingId)->pluck('id')->all();
            $this->eraseGuests($weddingId, $ids);

            DB::table('guestbook_entries')->where('wedding_id', $weddingId)->delete();
            DB::table('song_requests')->where('wedding_id', $weddingId)->update(['guest_name' => 'Guest']);
            DB::table('gift_claims')->where('wedding_id', $weddingId)->update(['claimer_name' => 'Guest', 'claimer_email' => null, 'message' => null]);
            DB::table('gallery_items')->where('wedding_id', $weddingId)->where('is_guest_upload', true)->update(['uploaded_by' => 'Guest']);
            DB::table('photo_removal_requests')->where('wedding_id', $weddingId)->update(PhotoRemovalRequest::FORGOTTEN);
            DB::table('okjt_contact_messages')->where('workspace_id', $weddingId)->delete();
            DB::table('notifications')->where('wedding_id', $weddingId)->delete();
            DB::table('revisions')->where('wedding_id', $weddingId)->whereIn('subject_type', self::PERSONAL_SUBJECTS)->delete();

            return count($ids);
        });
    }

    /** One person (an erasure request): their guest row(s) and anything carrying their name or email. */
    public function erasePerson(int $weddingId, ?int $guestId, string $name, ?string $email): void
    {
        DB::transaction(function () use ($weddingId, $guestId, $name, $email) {
            $ids = $guestId ? [$guestId] : [];
            if ($email) {
                $ids = array_merge($ids, DB::table('guests')->where('wedding_id', $weddingId)->where('email', $email)->pluck('id')->all());
            }
            $ids = array_values(array_unique($ids));
            $names = array_filter(array_merge([$name], DB::table('guests')->whereIn('id', $ids)->pluck('name')->all()));
            $this->eraseGuests($weddingId, $ids);

            foreach ($names as $n) {
                DB::table('gallery_items')->where('wedding_id', $weddingId)->where('is_guest_upload', true)->where('uploaded_by', $n)->update(['uploaded_by' => 'Guest']);
                DB::table('photo_removal_requests')->where('wedding_id', $weddingId)->where('name', $n)->update(PhotoRemovalRequest::FORGOTTEN);
                DB::table('guestbook_entries')->where('wedding_id', $weddingId)->where('guest_name', $n)->delete();
                DB::table('song_requests')->where('wedding_id', $weddingId)->where('guest_name', $n)->update(['guest_name' => 'Guest']);
                DB::table('gift_claims')->where('wedding_id', $weddingId)->where('claimer_name', $n)->update(['claimer_name' => 'Guest', 'claimer_email' => null, 'message' => null]);
                DB::table('okjt_contact_messages')->where('workspace_id', $weddingId)->where('name', $n)->delete();
            }
            if ($email) {
                DB::table('photo_removal_requests')->where('wedding_id', $weddingId)->where('contact', $email)->update(PhotoRemovalRequest::FORGOTTEN);
                DB::table('gift_claims')->where('wedding_id', $weddingId)->where('claimer_email', $email)->update(['claimer_name' => 'Guest', 'claimer_email' => null, 'message' => null]);
                DB::table('okjt_contact_messages')->where('workspace_id', $weddingId)->where('email', $email)->delete();
            }
            if ($ids) {
                DB::table('gift_claims')->whereIn('guest_id', $ids)->update(['claimer_name' => 'Guest', 'claimer_email' => null, 'message' => null]);
            }

            // History rows that copied their name or email.
            foreach (array_filter(array_merge($names, [$email])) as $term) {
                DB::table('revisions')->where('wedding_id', $weddingId)->whereIn('subject_type', self::PERSONAL_SUBJECTS)
                    ->where(fn ($q) => $q->where('before', 'like', '%'.$term.'%')->orWhere('after', 'like', '%'.$term.'%')->orWhere('subject_label', 'like', '%'.$term.'%'))
                    ->delete();
            }
        });
    }

    /**
     * The WhatsApp reminders sent to these guests (the kit's message log holds
     * their number and the words).
     *
     * @param  list<int>  $ids
     */
    public static function forgetMessages(array $ids): void
    {
        foreach (array_chunk($ids, 500) as $some) {
            DB::table('okjt_message_log')->where('subject_type', (new Guest)->getMorphClass())->whereIn('subject_id', $some)->delete();
        }
    }

    /** @param  list<int>  $ids */
    private function eraseGuests(int $weddingId, array $ids): void
    {
        if (! $ids) {
            return;
        }
        foreach (DB::table('guest_travel_details')->whereIn('guest_id', $ids)->whereNotNull('ticket_file_path')->pluck('ticket_file_path') as $path) {
            Storage::disk('local')->delete($path);
            Storage::disk('public')->delete($path);
        }
        DB::table('guest_travel_details')->whereIn('guest_id', $ids)->delete();

        foreach ($ids as $id) {
            DB::table('guests')->where('id', $id)->update([
                'name' => "Guest {$id}", 'email' => null, 'phone' => null, 'rsvp_message' => null, 'dietary_notes' => null,
                'song_request' => null, 'location_zone' => null, 'location_lat' => null, 'location_lng' => null, 'location_updated_at' => null,
                'reminder_via' => null, 'reminder_contact' => null, 'reminder_agreed_at' => null, 'reminder_sent_at' => null,
                'updated_at' => now(),
            ]);
        }
        self::forgetMessages($ids);
        DB::table('wedding_roles')->whereIn('guest_id', $ids)->update(['notes' => null]);
        DB::table('guest_stays')->whereIn('guest_id', $ids)->update(['notes' => null]);
        DB::table('revisions')->where('wedding_id', $weddingId)->where('subject_type', Guest::class)->whereIn('subject_id', $ids)->delete();
    }
}
