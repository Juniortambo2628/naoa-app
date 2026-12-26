<?php

namespace App\Services;

use Illuminate\Database\ConnectionInterface;
use Okjt\Kit\Backups\BackupService as KitBackupService;

/**
 * Backups: the OKJT kit's, with Naoa's upload folders, its off-site settings
 * (config/backups.php), and old backups brought up to today's guest lists.
 */
class BackupService extends KitBackupService
{
    protected function uploadFolders(): array
    {
        return [
            'uploads' => public_path('uploads'), // before per-wedding storage
            'storage' => storage_path('app/public'),
        ];
    }

    protected function offsite(): array
    {
        return (array) config('backups.offsite');
    }

    protected function restored(ConnectionInterface $db, array $data, array $existing): void
    {
        // A backup from before events had guest lists: invite everyone to
        // their wedding's main event again, as the 2026_10_26 migration did.
        if (! array_key_exists('event_guest', $data) && isset($existing['event_guest'])) {
            $this->inviteEveryoneToTheMainEvent($db);
        }
    }

    private function inviteEveryoneToTheMainEvent(ConnectionInterface $db): void
    {
        $now = now();
        foreach ($db->table('weddings')->select('id', 'event_date')->get() as $wedding) {
            $mainId = $db->table('events')->where('wedding_id', $wedding->id)->where('is_main', true)->value('id')
                ?? $db->table('events')->where('wedding_id', $wedding->id)->orderBy('event_date')->orderBy('id')->value('id');
            if ($mainId) {
                $db->table('events')->where('id', $mainId)->update(['is_main' => true]);
            } else {
                $mainId = $db->table('events')->insertGetId([
                    'wedding_id' => $wedding->id, 'is_main' => true, 'name' => 'Wedding day', 'visibility' => 'public',
                    'event_date' => $wedding->event_date ?? $now->toDateString(), 'created_at' => $now, 'updated_at' => $now,
                ]);
            }

            $db->table('guests')->where('wedding_id', $wedding->id)
                ->whereNotExists(fn ($q) => $q->from('event_guest')->whereColumn('event_guest.guest_id', 'guests.id')->where('event_guest.event_id', $mainId))
                ->select('id')->orderBy('id')
                ->chunk(500, fn ($guests) => $db->table('event_guest')->insert($guests->map(fn ($g) => [
                    'wedding_id' => $wedding->id, 'event_id' => $mainId, 'guest_id' => $g->id, 'created_at' => $now, 'updated_at' => $now,
                ])->all()));
        }
    }
}
