<?php

namespace App\Console\Commands;

use App\Mail\RetentionNotice;
use App\Models\Wedding;
use App\Services\Privacy\Retention;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

/**
 * Runs the retention schedule (plan §4.11), daily:
 * - emails owners `warn_days` before a wedding's guest data is cleared;
 * - clears guest data `guest_days` after the last event;
 * - deletes booking and payment records `financial_years` after it.
 *
 * Requests to delete someone's data are the OKJT kit's: okjt:retention
 * completes the ones that reached their deadline.
 */
class ApplyRetention extends Command
{
    protected $signature = 'naoa:retention {--dry-run : Only say what would happen}';

    protected $description = 'Warn owners, and clear guest data and old financial records';

    public function handle(Retention $retention): int
    {
        $dry = (bool) $this->option('dry-run');
        $today = now()->startOfDay();

        foreach (Wedding::query()->whereNull('financial_purged_at')->cursor() as $wedding) {
            $guestDay = $retention->guestDataDeletedOn($wedding);
            if (! $guestDay) {
                continue;
            }

            if (! $wedding->guest_data_purged_at) {
                if ($today->gte($guestDay)) {
                    $this->line("{$wedding->slug}: clearing guest data".($dry ? ' (dry run)' : ''));
                    if (! $dry) {
                        $retention->purgeGuests($wedding);
                    }
                } elseif (! $wedding->retention_warned_at && $today->gte($guestDay->copy()->subDays(config('naoa.retention.warn_days')))) {
                    $this->line("{$wedding->slug}: warning owners".($dry ? ' (dry run)' : ''));
                    if (! $dry) {
                        $this->notifyOwners($wedding, $guestDay->format('j F Y'));
                    }
                }
            }

            if ($today->gte($retention->financialRecordsDeletedOn($wedding))) {
                $this->line("{$wedding->slug}: deleting financial records".($dry ? ' (dry run)' : ''));
                if (! $dry) {
                    $retention->purgeFinancial($wedding);
                }
            }
        }

        return self::SUCCESS;
    }

    private function notifyOwners(Wedding $wedding, string $deletedOn): void
    {
        $owners = $wedding->members()->wherePivot('role', 'owner')->pluck('email')->filter();
        foreach ($owners as $email) {
            try {
                Mail::to($email)->send(new RetentionNotice($wedding, $deletedOn));
            } catch (\Throwable $e) {
                Log::warning('Retention notice failed', ['wedding' => $wedding->id, 'error' => $e->getMessage()]);
            }
        }
        $wedding->forceFill(['retention_warned_at' => now()])->save();
    }
}
