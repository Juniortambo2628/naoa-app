<?php

namespace App\Http\Controllers\Api;

use App\Events\GuestCheckedIn;
use App\Http\Controllers\Controller;
use App\Models\Guest;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use SimpleSoftwareIO\QrCode\Facades\QrCode;

class CheckInController extends Controller
{
    use ApiResponse;

    public function generateQR(Guest $guest): JsonResponse
    {
        if (! $guest->qr_code) {
            $guest->qr_code = 'QR-'.strtoupper(Str::random(10));
            $guest->save();
        }

        $qrCode = QrCode::format('png')
            ->size(300)
            ->margin(2)
            ->generate($guest->qr_code);

        return $this->successResponse([
            'qr_code' => $guest->qr_code,
            'qr_image' => 'data:image/png;base64,'.base64_encode($qrCode),
            'guest' => $guest,
        ]);
    }

    /**
     * Check a guest in by their QR code — at the main event, or at the event
     * named by `event_id`. A guest's code is the same for every event.
     */
    public function checkIn(Request $request): JsonResponse
    {
        $request->validate([
            'qr_code' => 'required|string',
        ]);
        $event = InvitationController::eventFrom($request);

        $guest = Guest::with('table')->where('qr_code', $request->qr_code)->first();

        if (! $guest) {
            return $this->notFoundResponse('Invalid QR code. Guest not found.');
        }

        if (! $event->is_main) {
            $attendance = $guest->attendanceFor($event);
            if (! $attendance) {
                return $this->errorResponse("{$guest->name} isn't on the guest list for {$event->name}.", 422, ['guest' => $guest]);
            }
            if ($attendance['checked_in_at']) {
                return $this->errorResponse('Guest already checked in at '.\Illuminate\Support\Carbon::parse($attendance['checked_in_at'])->format('g:i A'), 400, ['guest' => $guest]);
            }
            $guest->updateAttendanceFor($event, ['checked_in_at' => now()]);

            return $this->successResponse(['guest' => $guest, 'event_id' => $event->id], 'Welcome, '.$guest->name.'!');
        }

        if ($guest->checked_in_at) {
            return $this->errorResponse(
                'Guest already checked in at '.$guest->checked_in_at->format('g:i A'),
                400,
                ['guest' => $guest]
            );
        }

        $guest->checked_in_at = now();
        $guest->save();

        // Load table relationship for broadcasting
        $guest->load('table');

        // Broadcast the check-in event
        event(new GuestCheckedIn($guest));

        return $this->successResponse(
            ['guest' => $guest],
            'Welcome, '.$guest->name.'!'
        );
    }

    public function getStats(Request $request): JsonResponse
    {
        $event = InvitationController::eventFrom($request);
        $total = Guest::invitedTo($event)->withStatusFor($event, 'confirmed')->count();
        $checkedIn = Guest::invitedTo($event)->checkedInFor($event)->count();

        return $this->successResponse([
            'total_expected' => $total,
            'checked_in' => $checkedIn,
            'remaining' => $total - $checkedIn,
            'percentage' => $total > 0 ? round(($checkedIn / $total) * 100) : 0,
        ]);
    }

    public function getCheckedInGuests(Request $request): JsonResponse
    {
        $event = InvitationController::eventFrom($request);
        if (! $event->is_main) {
            $rows = \App\Models\EventGuest::where('event_id', $event->id)->whereNotNull('checked_in_at')
                ->with(['guest:id,name,group', 'table:id,name'])->orderByDesc('checked_in_at')->get()
                ->filter(fn ($row) => $row->guest)
                ->map(fn ($row) => [
                    'id' => $row->guest->id,
                    'name' => $row->guest->name,
                    'group' => $row->guest->group,
                    'table_id' => $row->table_id,
                    'table_name' => $row->table?->name,
                    'checked_in_at' => $row->checked_in_at,
                ])->values();

            return $this->successResponse($rows);
        }

        $guests = Guest::checkedIn()
            ->with('table:id,name')
            ->orderBy('checked_in_at', 'desc')
            ->get()
            ->map(function ($guest) {
                return [
                    'id' => $guest->id,
                    'name' => $guest->name,
                    'group' => $guest->group,
                    'table_id' => $guest->table_id,
                    'table_name' => $guest->table?->name,
                    'checked_in_at' => $guest->checked_in_at,
                ];
            });

        return $this->successResponse($guests);
    }
}
