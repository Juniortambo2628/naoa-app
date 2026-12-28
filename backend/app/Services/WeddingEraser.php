<?php

namespace App\Services;

use App\Models\Wedding;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;

/**
 * Deletes a wedding for good: every row it owns, its people's access to it
 * and its uploaded files. The account, its payments and people's sign-ins
 * stay (they may belong to other weddings).
 */
class WeddingEraser
{
    /** Tables whose rows belong to one wedding (as in the 2026_10_16 tenancy migration). */
    public const TABLES = [
        'guests', 'invitations', 'event_guest', 'invitation_designs', 'events', 'schedule_items', 'live_updates', 'gifts', 'gift_claims',
        'settings', 'tables', 'photo_removal_requests', 'gallery_items', 'page_contents', 'playlist_songs', 'played_songs', 'song_requests', 'guestbook_entries',
        'polaroid_images', 'faqs', 'guest_travel_details', 'emergency_numbers',
        'revisions', 'admin_module_visits', 'notifications',
        'tasks', 'budget_payments', 'budget_items',
    ];

    /** The OKJT kit's tables that hold a wedding's rows by workspace_id: its enquiries, requests to delete data and M-Pesa prompts. */
    public const KIT_TABLES = ['okjt_contact_messages', 'okjt_erasure_requests', 'okjt_mpesa_payments'];

    /** @return array<string, int> rows removed per table */
    public function erase(Wedding $wedding): array
    {
        $removed = DB::transaction(function () use ($wedding) {
            $counts = [];
            Privacy\GuestEraser::forgetMessages(DB::table('guests')->where('wedding_id', $wedding->id)->pluck('id')->all());
            foreach (self::TABLES as $table) {
                if (Schema::hasTable($table) && Schema::hasColumn($table, 'wedding_id')) {
                    $counts[$table] = DB::table($table)->where('wedding_id', $wedding->id)->delete();
                }
            }
            foreach (self::KIT_TABLES as $table) {
                if (Schema::hasTable($table)) {
                    $counts[$table] = DB::table($table)->where('workspace_id', $wedding->id)->delete();
                }
            }
            $counts['wedding_user'] = DB::table('wedding_user')->where('wedding_id', $wedding->id)->delete();
            $wedding->delete();

            return array_filter($counts);
        });

        Storage::disk('public')->deleteDirectory('weddings/'.$wedding->id);

        return $removed;
    }
}
