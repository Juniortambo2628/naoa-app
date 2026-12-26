<?php

namespace App\Console\Commands;

use App\Models\Guest;
use App\Models\Wedding;
use App\Support\RsvpReminder;
use App\Tenancy\CurrentWedding;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;

/**
 * The reminders to RSVP that guests asked for (App\Support\RsvpReminder):
 * each is sent once, on its day or as soon after as it can be while there is
 * still time to reply. Addresses and numbers no longer needed are deleted, sent or not:
 * the guest has answered, or the date to reply by has passed.
 */
class RemindRsvps extends Command
{
    protected $signature = 'rsvps:remind';

    protected $description = 'Send the reminders to RSVP that guests asked for';

    public function handle(RsvpReminder $reminder): int
    {
        $sent = 0;
        $asked = Guest::withoutGlobalScope('wedding')->withTrashed()->whereNotNull('reminder_contact')->get()->groupBy('wedding_id');

        foreach ($asked as $weddingId => $guests) {
            $wedding = Wedding::find($weddingId);
            if (! $wedding) {
                continue;
            }
            CurrentWedding::set($wedding);
            $today = RsvpReminder::today();
            $replyBy = RsvpReminder::replyBy();
            foreach ($guests as $guest) {
                if ($guest->trashed() || ! RsvpReminder::isWaitedFor($guest) || ! $replyBy || $today->gt($replyBy)) {
                    $reminder->forget($guest);

                    continue;
                }
                $day = RsvpReminder::dayFor($guest->reminder_agreed_at);
                // No day left means the wedding moved closer: remind them now, while they can still reply.
                if ((! $day || $today->gte($day)) && $reminder->canSend($guest) && RsvpReminder::weddingIsOpen()) {
                    try {
                        $reminder->send($guest);
                        $sent++;
                    } catch (\Throwable $e) {
                        // Kept, so tomorrow tries again while there is still time to reply.
                        Log::warning("RSVP reminder for guest {$guest->id} could not be sent: {$e->getMessage()}");
                    }
                }
            }
        }
        CurrentWedding::set(null);
        $this->info("Sent {$sent} reminder(s).");

        return self::SUCCESS;
    }
}
