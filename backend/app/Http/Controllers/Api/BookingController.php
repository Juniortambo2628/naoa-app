<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Storefront;
use App\Services\Storefronts\BookingService;
use App\Services\Storefronts\StorefrontPresenter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/**
 * The current wedding's bookings of storefronts: accepting or declining a
 * storefront's terms, the bookings made, the PDF agreement, and cancelling
 * (showing what the accepted terms give back).
 */
class BookingController extends Controller
{
    public function __construct(private BookingService $bookings, private StorefrontPresenter $present) {}

    public function index(): JsonResponse
    {
        $list = Booking::with('storefront', 'service', 'space', 'event', 'acceptance')->latest('id')->get();

        return response()->json(['data' => $list->map(fn (Booking $b) => $this->row($b))->values()]);
    }

    public function store(Request $request, string $slug): JsonResponse
    {
        $storefront = Storefront::where('slug', $slug)->firstOrFail();
        $data = $request->validate([
            'terms_id' => 'required|integer',
            'accept' => 'accepted',
            'service_id' => 'nullable|integer',
            'package' => 'nullable|string|max:120',
            'space_id' => 'nullable|integer',
            'event_id' => 'nullable|integer',
            'price' => 'nullable|numeric|min:0',
            'guests' => 'nullable|integer|min:1|max:100000',
            'start_time' => 'nullable|date_format:H:i',
            'end_time' => 'nullable|date_format:H:i',
            'delivery_date' => 'required|date',
            'notes' => 'nullable|string|max:2000',
        ]);
        $booking = $this->bookings->accept($storefront, $data, $request->user(), $request->ip(), $request->userAgent());

        return response()->json(['data' => $this->row($booking->load('service', 'space', 'event'))], 201);
    }

    public function decline(Request $request, string $slug): JsonResponse
    {
        $storefront = Storefront::where('slug', $slug)->where('status', Storefront::STATUS_PUBLISHED)->firstOrFail();
        $request->validate(['terms_id' => 'required|integer']);
        $this->bookings->decline($storefront, (int) $request->input('terms_id'), $request->user(), $request->ip(), $request->userAgent());

        return response()->json(['data' => ['declined' => true]]);
    }

    public function agreement(Booking $booking): Response
    {
        $acceptance = $booking->acceptance()->firstOrFail();

        return response($this->bookings->pdf($acceptance), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => "attachment; filename=\"booking-{$booking->id}-agreement.pdf\"",
        ]);
    }

    public function cancel(Request $request, Booking $booking): JsonResponse
    {
        abort_if(in_array($booking->status, [Booking::CANCELLED, Booking::DECLINED], true), 422, 'This booking is already closed.');
        $request->validate(['reason' => 'nullable|string|max:1000']);
        $refund = $this->bookings->cancellationRefund($booking);
        $booking->update(['status' => Booking::CANCELLED, 'notes' => trim(($booking->notes ? $booking->notes."\n" : '').'Cancelled: '.($request->input('reason') ?: 'no reason given'))]);

        return response()->json(['data' => $this->row($booking->fresh(['storefront', 'service', 'space', 'event', 'acceptance'])) + ['refund' => $refund]]);
    }

    public function refundPreview(Booking $booking): JsonResponse
    {
        return response()->json(['data' => $this->bookings->cancellationRefund($booking)]);
    }

    private function row(Booking $b): array
    {
        return $b->only('id', 'status', 'price', 'guests', 'package', 'notes', 'vendor_note', 'budget_item_id', 'vendor_id') + [
            'event_date' => $b->event_date?->toDateString(),
            'delivery_date' => $b->delivery_date?->toDateString(),
            'start_time' => $b->start_time ? substr($b->start_time, 0, 5) : null,
            'end_time' => $b->end_time ? substr($b->end_time, 0, 5) : null,
            'storefront' => $b->storefront ? ['slug' => $b->storefront->slug, 'name' => $b->storefront->displayName(), 'is_venue' => $b->storefront->is_venue] : null,
            'service' => $b->service?->only('id', 'name', 'category'),
            'space' => $b->space?->only('id', 'name'),
            'event' => $b->event?->only('id', 'name'),
            'terms_version' => $b->acceptance?->terms_snapshot['terms']['version'] ?? null,
            'accepted_at' => $b->acceptance?->created_at?->toIso8601String(),
            'emailed_to' => $b->acceptance?->emailed_to ?? [],
            'vendor_responded_at' => $b->vendor_responded_at?->toIso8601String(),
        ];
    }
}
