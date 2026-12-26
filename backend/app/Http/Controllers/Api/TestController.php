<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\FlightStatusNotification;
use App\Models\Event;
use App\Models\Guest;
use App\Models\LiveUpdate;
use App\Models\PolaroidImage;
use App\Models\Table;
use App\Traits\ApiResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Okjt\Kit\Health\Check;
use Okjt\Kit\Health\Health;

class TestController extends Controller
{
    use ApiResponse;

    /**
     * The kit's health check (database, cache, email, background jobs, file
     * storage, app settings), with Naoa's live updates and counts beside it.
     */
    public function healthCheck()
    {
        Health::check('broadcasting', function () {
            $driver = config('broadcasting.default');

            return in_array($driver, ['log', 'null', null], true)
                ? Check::warning('Live updates are not sent: the driver is "'.($driver ?? 'null').'"')
                : Check::ok("Driver: {$driver}");
        }, label: 'Live updates', group: 'System');

        foreach ($this->entityCounts() as $label => $count) {
            Health::count($label, fn () => $count);
        }

        return $this->successResponse(Health::run());
    }

    /**
     * Quick endpoint stats — counts for key entities.
     */
    public function stats()
    {
        return $this->successResponse($this->entityCounts());
    }

    /** @return array<string, int> */
    private function entityCounts(): array
    {
        return [
            'guests' => Guest::count(),
            'tables' => Table::count(),
            'polaroid_images' => PolaroidImage::count(),
            'schedule_events' => Event::count(),
            'live_updates' => LiveUpdate::count(),
        ];
    }

    /**
     * Simulate a live update broadcast.
     */
    public function simulateLiveUpdate(Request $request)
    {
        $request->validate([
            'message' => 'required|string|max:500',
            'type' => 'nullable|in:normal,important,alert',
        ]);

        $update = LiveUpdate::create([
            'message' => $request->message,
            'type' => $request->type ?? 'normal',
        ]);

        if (class_exists(\App\Events\LiveUpdatePosted::class)) {
            event(new \App\Events\LiveUpdatePosted($update));
        }

        return $this->successResponse($update, 'Live update posted');
    }

    /**
     * Simulate a polaroid image upload.
     */
    public function simulatePolaroid(Request $request)
    {
        $request->validate([
            'note' => 'nullable|string|max:255',
            'location' => 'nullable|string|max:255',
        ]);

        $image = PolaroidImage::create([
            'image_path' => '/storage/polaroids/placeholder.svg',
            'note' => $request->note ?? 'Test polaroid from admin',
            'location' => $request->location ?? 'Test Lab',
            'taken_at' => now(),
        ]);

        if (class_exists(\App\Events\PolaroidImageCreated::class)) {
            event(new \App\Events\PolaroidImageCreated($image));
        }

        return $this->successResponse($image, 'Polaroid simulated');
    }

    /**
     * Send a test email to a specific address.
     */
    public function sendTestEmail(Request $request)
    {
        $request->validate([
            'email' => 'required|email',
            'type' => 'required|in:invitation,rsvp_confirmation',
        ]);

        $email = $request->email;
        $type = $request->type;

        try {
            Mail::send([], [], function ($message) use ($email, $type) {
                $message->to($email)
                    ->subject('Test Email: '.ucfirst(str_replace('_', ' ', $type)))
                    ->html("<h1>This is a test email</h1><p>Type: $type</p><p>If you see this, email sending is configured correctly!</p>");
            });

            return $this->successResponse(null, 'Test email sent successfully!');
        } catch (\Exception $e) {
            return $this->errorResponse('Failed to send email', 500, $e->getMessage());
        }
    }

    /**
     * Send a test flight notification email.
     */
    public function sendTestFlightNotification(Request $request)
    {
        $request->validate([
            'email' => 'required|email',
            'type' => 'required|in:delayed,cancelled,gate_change,diverted,status_change',
        ]);

        $testFlights = [
            'delayed' => [
                'flight_number' => 'KQ 100',
                'status' => 'active',
                'airline' => 'Kenya Airways',
                'departure_iata' => 'NBO',
                'departure_airport' => 'Jomo Kenyatta International',
                'arrival_iata' => 'MBA',
                'arrival_airport' => 'Moi International Airport',
                'departure_scheduled' => '2026-09-15T08:00:00',
                'arrival_scheduled' => '2026-09-15T09:30:00',
                'arrival_estimated' => '2026-09-15T10:15:00',
                'delay_arrival' => 45,
                'arrival_gate' => 'B12',
                'arrival_terminal' => '1A',
            ],
            'cancelled' => [
                'flight_number' => 'BA 274',
                'status' => 'cancelled',
                'airline' => 'British Airways',
                'departure_iata' => 'LHR',
                'departure_airport' => 'Heathrow',
                'arrival_iata' => 'NBO',
                'arrival_airport' => 'Jomo Kenyatta International',
                'departure_scheduled' => '2026-09-14T20:00:00',
                'arrival_scheduled' => '2026-09-15T06:00:00',
                'arrival_estimated' => null,
                'delay_arrival' => 0,
                'arrival_gate' => null,
                'arrival_terminal' => '5',
            ],
            'gate_change' => [
                'flight_number' => 'ET 302',
                'status' => 'active',
                'airline' => 'Ethiopian Airlines',
                'departure_iata' => 'ADD',
                'departure_airport' => 'Bole International',
                'arrival_iata' => 'NBO',
                'arrival_airport' => 'Jomo Kenyatta International',
                'departure_scheduled' => '2026-09-15T06:00:00',
                'arrival_scheduled' => '2026-09-15T08:30:00',
                'arrival_estimated' => '2026-09-15T08:25:00',
                'delay_arrival' => 0,
                'arrival_gate' => 'C23',
                'arrival_terminal' => '1A',
            ],
            'diverted' => [
                'flight_number' => 'QK 401',
                'status' => 'diverted',
                'airline' => 'Kenya Airways',
                'departure_iata' => 'MBA',
                'departure_airport' => 'Moi International',
                'arrival_iata' => 'NBO',
                'arrival_airport' => 'Jomo Kenyatta International',
                'departure_scheduled' => '2026-09-15T10:00:00',
                'arrival_scheduled' => '2026-09-15T11:30:00',
                'arrival_estimated' => '2026-09-15T12:00:00',
                'delay_arrival' => 30,
                'arrival_gate' => null,
                'arrival_terminal' => '1A',
            ],
            'status_change' => [
                'flight_number' => 'PW 310',
                'status' => 'landed',
                'airline' => 'Precision Air',
                'departure_iata' => 'DAR',
                'departure_airport' => 'Julius Nyerere International',
                'arrival_iata' => 'NBO',
                'arrival_airport' => 'Jomo Kenyatta International',
                'departure_scheduled' => '2026-09-15T07:00:00',
                'arrival_scheduled' => '2026-09-15T09:00:00',
                'arrival_estimated' => '2026-09-15T08:55:00',
                'delay_arrival' => 0,
                'arrival_gate' => 'A08',
                'arrival_terminal' => '1A',
            ],
        ];

        $type = $request->type;
        $flightData = $testFlights[$type];
        $guestName = 'Test Guest';
        $flightNumber = $flightData['flight_number'];

        $previousStatus = match ($type) {
            'delayed' => ['status' => 'active', 'delay_arrival' => 15],
            'cancelled' => ['status' => 'scheduled', 'delay_arrival' => 0],
            'gate_change' => ['status' => 'active', 'arrival_gate' => 'B15'],
            'diverted' => ['status' => 'active', 'arrival_gate' => 'A10'],
            default => null,
        };

        try {
            Mail::to($request->email)->send(
                new FlightStatusNotification(
                    guestName: $guestName,
                    flightNumber: $flightNumber,
                    status: $flightData['status'],
                    flightData: $flightData,
                    previousStatus: $previousStatus,
                    changeType: $type,
                )
            );

            return $this->successResponse(null, "Test flight notification ({$type}) sent to {$request->email}");
        } catch (\Exception $e) {
            return $this->errorResponse('Failed to send flight notification', 500, $e->getMessage());
        }
    }
}
