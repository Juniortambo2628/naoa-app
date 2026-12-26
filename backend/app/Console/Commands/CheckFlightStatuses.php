<?php

namespace App\Console\Commands;

use App\Mail\FlightStatusNotification;
use App\Models\GuestTravelDetail;
use App\Models\Wedding;
use App\Services\FlightService;
use App\Tenancy\CurrentWedding;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class CheckFlightStatuses extends Command
{
    protected $signature = 'flights:check-status';

    protected $description = 'Check flight statuses and send notifications for changes';

    /** Each active wedding in turn: its guests' flights. Updates go to the guest alone — their travel is theirs. */
    public function handle(FlightService $flightService): int
    {
        Wedding::where('status', Wedding::STATUS_ACTIVE)->orderBy('id')->each(function (Wedding $wedding) use ($flightService) {
            $this->line("— {$wedding->name}");
            CurrentWedding::run($wedding, fn () => $this->checkWedding($flightService));
        });

        return Command::SUCCESS;
    }

    private function checkWedding(FlightService $flightService): void
    {
        $travelDetails = GuestTravelDetail::whereNotNull('flight_number')
            ->where('flight_number', '!=', '')
            ->where(function ($query) {
                $query->whereNull('last_flight_check_at')
                    ->orWhere('last_flight_check_at', '<', now()->subMinutes(30));
            })
            ->whereHas('guest', function ($query) {
                $query->where('rsvp_status', 'confirmed');
            })
            ->with('guest')
            ->get();

        if ($travelDetails->isEmpty()) {
            $this->info('No flights to check.');

            return;
        }
        $this->info("Checking {$travelDetails->count()} flights...");

        $notificationsSent = 0;

        foreach ($travelDetails as $detail) {
            try {
                $flightData = $flightService->lookupFlight(
                    $detail->flight_number,
                    $detail->flight_departure?->format('Y-m-d')
                );

                if (! $flightData) {
                    $this->warn("Could not fetch data for flight {$detail->flight_number}");

                    continue;
                }

                $previousSnapshot = $detail->flight_status_snapshot;
                $changeType = $this->detectChange($previousSnapshot, $flightData);

                // Update snapshot
                $detail->update([
                    'flight_status_snapshot' => $flightData,
                    'last_flight_check_at' => now(),
                ]);

                // Tell the guest (only them) about a significant change.
                if ($changeType && filled($detail->guest?->email)) {
                    Mail::to($detail->guest->email)->send(
                        new FlightStatusNotification(
                            guestName: $detail->guest->name,
                            flightNumber: $detail->flight_number,
                            status: $flightData['status'] ?? 'unknown',
                            flightData: $flightData,
                            previousStatus: $previousSnapshot,
                            changeType: $changeType,
                        )
                    );

                    $notificationsSent++;
                    $this->info("Notification sent for {$detail->guest->name}'s flight {$detail->flight_number} ({$changeType})");
                }

                // Small delay to respect API rate limits
                usleep(500000); // 0.5 seconds

            } catch (\Exception $e) {
                Log::error("Flight check failed for {$detail->flight_number}: ".$e->getMessage());
                $this->error("Error checking flight {$detail->flight_number}: {$e->getMessage()}");
            }
        }

        $this->info("Done. Checked {$travelDetails->count()} flights, sent {$notificationsSent} notifications.");
    }

    private function detectChange(?array $previous, array $current): ?string
    {
        if (! $previous) {
            // First time checking - only notify if already delayed or cancelled
            $status = $current['status'] ?? '';
            if ($status === 'cancelled') {
                return 'cancelled';
            }
            if (($current['delay_arrival'] ?? 0) > 15) {
                return 'delayed';
            }

            return null;
        }

        $prevStatus = $previous['status'] ?? '';
        $currStatus = $current['status'] ?? '';

        // Status changed to cancelled
        if ($prevStatus !== 'cancelled' && $currStatus === 'cancelled') {
            return 'cancelled';
        }

        // Status changed to diverted
        if ($prevStatus !== 'diverted' && $currStatus === 'diverted') {
            return 'diverted';
        }

        // Delay increased significantly (> 15 min change)
        $prevDelay = $previous['delay_arrival'] ?? 0;
        $currDelay = $current['delay_arrival'] ?? 0;
        if ($currDelay > $prevDelay + 15) {
            return 'delayed';
        }

        // Gate changed
        $prevGate = $previous['arrival_gate'] ?? null;
        $currGate = $current['arrival_gate'] ?? null;
        if ($prevGate && $currGate && $prevGate !== $currGate) {
            return 'gate_change';
        }

        // Status changed (e.g., from scheduled to active)
        if ($prevStatus !== $currStatus && in_array($currStatus, ['active', 'landed'])) {
            return 'status_change';
        }

        return null;
    }
}
