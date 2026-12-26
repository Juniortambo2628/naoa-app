<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Account;
use App\Models\Booking;
use App\Models\Storefront;
use App\Models\StorefrontTerms;
use App\Models\StorefrontVerification;
use App\Models\TermsAcceptance;
use App\Models\VenueSpace;
use App\Services\Storefronts\BookingService;
use App\Services\Storefronts\StorefrontChecklist;
use App\Services\Storefronts\StorefrontEditor;
use App\Services\Storefronts\StorefrontPresenter;
use App\Services\Storefronts\StorefrontVerifier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * A vendor's own storefront: the onboarding stepper saves each step here as
 * the vendor goes (business details → verification → services → terms →
 * payment methods → portfolio → venue → review), then publishes once every
 * required field is filled.
 */
class MyStorefrontController extends Controller
{
    public function __construct(private StorefrontEditor $editor, private StorefrontPresenter $present, private StorefrontChecklist $checklist) {}

    public function show(Request $request): JsonResponse
    {
        return $this->payload($this->storefront($request));
    }

    public function saveStep(Request $request, string $step): JsonResponse
    {
        abort_unless(in_array($step, ['business', 'services', 'terms', 'payments', 'venue'], true), 404);
        $s = $this->storefront($request);

        match ($step) {
            'business' => $this->editor->business($s, $request->validate([
                'legal_name' => 'nullable|string|max:191',
                'trading_name' => 'nullable|string|max:191',
                'business_type' => ['nullable', Rule::in(Storefront::BUSINESS_TYPES)],
                'kra_pin' => 'nullable|string|max:20',
                'brs_number' => 'nullable|string|max:40',
                'phone' => 'nullable|string|max:50',
                'email' => 'nullable|email|max:191',
                'website' => 'nullable|url|max:191',
                'county' => 'nullable|string|max:60',
                'town' => 'nullable|string|max:80',
                'description' => 'nullable|string|max:2000',
                'is_venue' => 'sometimes|boolean',
            ])),
            'services' => $this->editor->services($s, $request->validate([
                'services' => 'present|array|max:30',
                'services.*.id' => 'nullable|integer',
                'services.*.category' => ['required', Rule::in(array_keys(Storefront::CATEGORIES))],
                'services.*.name' => 'required|string|max:191',
                'services.*.description' => 'nullable|string|max:2000',
                'services.*.inclusions' => 'nullable|array|max:40',
                'services.*.inclusions.*' => 'nullable|string|max:191',
                'services.*.price_type' => ['required', Rule::in(['total', 'from'])],
                'services.*.price' => 'nullable|numeric|min:0',
                'services.*.price_includes_tax' => 'boolean',
                'services.*.packages' => 'nullable|array|max:10',
                'services.*.packages.*.name' => 'required|string|max:120',
                'services.*.packages.*.price' => 'required|numeric|min:0',
                'services.*.packages.*.inclusions' => 'nullable|array',
                'services.*.extras' => 'nullable|array|max:20',
                'services.*.extras.*.label' => 'required|string|max:120',
                'services.*.extras.*.price' => 'required|numeric|min:0',
                'services.*.extras.*.unit' => ['required', Rule::in(['flat', 'per_hour', 'per_guest', 'per_day'])],
            ])['services']),
            'terms' => $this->editor->terms($s, $request->validate([
                'payment_stages' => 'sometimes|array|max:10',
                'payment_stages.*.label' => 'required|string|max:120',
                'payment_stages.*.percent' => 'required|numeric|min:0|max:100',
                'payment_stages.*.due_rule' => ['required', Rule::in(StorefrontTerms::DUE_RULES)],
                'payment_stages.*.offset_days' => 'nullable|integer|min:0|max:730',
                'payment_stages.*.refundable' => 'boolean',
                'refundable_deposit' => 'nullable|numeric|min:0',
                'refund_note' => 'nullable|string|max:2000',
                'cancellation_by_client' => 'sometimes|array|max:8',
                'cancellation_by_client.*.days_before' => 'required|integer|min:0|max:1000',
                'cancellation_by_client.*.refund_percent' => 'required|numeric|min:0|max:100',
                'cancellation_by_vendor' => 'nullable|string|max:2000',
                'postponement' => 'nullable|string|max:2000',
                'late_delivery' => 'nullable|string|max:2000',
                'delivery_time' => 'nullable|string|max:191',
                'guest_count' => 'nullable|array',
                'guest_count.minimum' => 'nullable|integer|min:0',
                'guest_count.tolerance_percent' => 'nullable|numeric|min:0|max:100',
                'guest_count.note' => 'nullable|string|max:500',
                'overtime' => 'nullable|array',
                'overtime.rate_per_hour' => 'nullable|numeric|min:0',
                'overtime.note' => 'nullable|string|max:500',
                'complaints_channel' => 'nullable|string|max:1000',
            ])),
            'payments' => $s->update($request->validate([
                'payment_methods' => 'present|array|max:6',
                'payment_methods.*.method' => ['required', Rule::in(['mpesa_paybill', 'mpesa_till', 'mpesa_number', 'bank'])],
                'payment_methods.*.number' => 'required|string|max:40',
                'payment_methods.*.account' => 'nullable|string|max:80',
                'payment_methods.*.bank' => 'nullable|string|max:80',
                'payment_methods.*.branch' => 'nullable|string|max:80',
                'payment_methods.*.swift' => 'nullable|string|max:20',
                'payment_methods.*.currency' => 'nullable|string|size:3',
                'payment_methods.*.name' => 'nullable|string|max:120',
                'etims' => ['sometimes', Rule::in(['none', 'self_declared'])],
            ])),
            'venue' => $this->editor->venue($s, $request->validate([
                'house_rules' => 'sometimes|array',
                'house_rules.music_off_by' => 'nullable|date_format:H:i',
                'house_rules.no_music_cutoff' => 'boolean',
                'house_rules.hire_from' => 'nullable|date_format:H:i',
                'house_rules.hire_until' => 'nullable|date_format:H:i',
                'house_rules.setup_from' => ['nullable', Rule::in(['day_before', 'same_day'])],
                'house_rules.breakdown_by' => 'nullable|date_format:H:i',
                'house_rules.breakdown_next_day' => 'boolean',
                'house_rules.breakdown_penalty' => 'nullable|numeric|min:0',
                'house_rules.caterer_insurance' => 'boolean',
                'house_rules.no_plastic_walkways' => 'boolean',
                'house_rules.other' => 'nullable|array|max:15',
                'house_rules.other.*' => 'string|max:300',
                'spaces' => 'sometimes|array|max:20',
                'spaces.*.id' => 'nullable|integer',
                'spaces.*.name' => 'required|string|max:120',
                'spaces.*.setting' => ['required', Rule::in(['indoor', 'outdoor', 'covered'])],
                'spaces.*.area_sqm' => 'nullable|integer|min:0',
                'spaces.*.capacity' => 'nullable|array',
                'spaces.*.capacity.*' => 'nullable|integer|min:0',
                'spaces.*.fee' => 'nullable|numeric|min:0',
                'spaces.*.mandatory_extras' => 'nullable|array',
                'spaces.*.mandatory_extras.*.label' => 'required|string|max:120',
                'spaces.*.mandatory_extras.*.price' => 'required|numeric|min:0',
                'spaces.*.optional_extras' => 'nullable|array',
                'spaces.*.optional_extras.*.label' => 'required|string|max:120',
                'spaces.*.optional_extras.*.price' => 'required|numeric|min:0',
                'spaces.*.embed_url' => ['nullable', 'url', 'max:191', 'regex:#^https://#'],
                'room_types' => 'sometimes|array|max:20',
                'room_types.*.id' => 'nullable|integer',
                'room_types.*.name' => 'required|string|max:120',
                'room_types.*.count' => 'required|integer|min:1',
                'room_types.*.rates' => 'nullable|array',
                'room_types.*.rates.*' => 'nullable|numeric|min:0',
            ])),
        };

        // A live storefront that loses a required field goes back to draft.
        $s->refresh();
        if ($s->status === Storefront::STATUS_PUBLISHED && ! $this->checklist->complete($s)) {
            $s->update(['status' => Storefront::STATUS_DRAFT]);
        }
        if ($request->filled('next_step') && in_array($request->input('next_step'), Storefront::STEPS, true)) {
            $s->update(['step' => $request->input('next_step')]);
        }

        return $this->payload($s);
    }

    public function step(Request $request): JsonResponse
    {
        $s = $this->storefront($request);
        $s->update($request->validate(['step' => ['required', Rule::in(Storefront::STEPS)]]));

        return $this->payload($s);
    }

    public function checkPin(Request $request, StorefrontVerifier $verifier): JsonResponse
    {
        $s = $this->storefront($request);
        abort_if(! $s->kra_pin, 422, 'Enter your KRA PIN first.');
        $verifier->checkPin($s);

        return $this->payload($s);
    }

    public function uploadCr12(Request $request): JsonResponse
    {
        $s = $this->storefront($request);
        $request->validate(['file' => 'required|file|mimes:pdf,jpg,jpeg,png|max:10240']);
        $path = $request->file('file')->store("storefronts/{$s->id}/cr12", 'local');
        $s->verifications()->create([
            'check' => 'brs_cr12', 'status' => StorefrontVerification::PENDING, 'value' => $s->brs_number,
            'detail' => 'CR12 received; Naoa will check it.', 'document_path' => $path,
        ]);

        return $this->payload($s);
    }

    public function addPhoto(Request $request): JsonResponse
    {
        $s = $this->storefront($request);
        $request->validate(['photo' => 'required|image|max:8192', 'caption' => 'nullable|string|max:191']);
        abort_if($s->photos()->count() >= 30, 422, 'A storefront can have up to 30 photos.');
        $s->photos()->create([
            'path' => $request->file('photo')->store("storefronts/{$s->id}/photos", 'public'),
            'caption' => $request->input('caption'),
            'order' => (int) $s->photos()->max('order') + 1,
        ]);

        return $this->payload($s);
    }

    public function removePhoto(Request $request, int $photo): JsonResponse
    {
        $s = $this->storefront($request);
        $s->photos()->whereKey($photo)->firstOrFail()->delete();
        if ($s->status === Storefront::STATUS_PUBLISHED && ! $this->checklist->complete($s->fresh())) {
            $s->update(['status' => Storefront::STATUS_DRAFT]);
        }

        return $this->payload($s);
    }

    public function floorPlan(Request $request, int $space): JsonResponse
    {
        $s = $this->storefront($request);
        $request->validate(['file' => 'required|file|mimes:pdf,jpg,jpeg,png,webp|max:10240']);
        /** @var VenueSpace $model */
        $model = $s->spaces()->whereKey($space)->firstOrFail();
        $model->update(['floor_plan_path' => $request->file('file')->store("storefronts/{$s->id}/plans", 'public')]);

        return $this->payload($s);
    }

    public function publish(Request $request): JsonResponse
    {
        $s = $this->storefront($request);
        abort_if($s->status === Storefront::STATUS_SUSPENDED, 403, 'Naoa has paused this storefront.');
        $missing = $this->checklist->missing($s);
        if ($missing !== []) {
            return response()->json(['message' => 'Some required details are still missing.', 'missing' => $missing], 422);
        }
        $s->update(['status' => Storefront::STATUS_PUBLISHED, 'published_at' => $s->published_at ?? now(), 'step' => 'review']);

        return $this->payload($s);
    }

    public function unpublish(Request $request): JsonResponse
    {
        $s = $this->storefront($request);
        abort_if($s->status === Storefront::STATUS_SUSPENDED, 403, 'Naoa has paused this storefront.');
        $s->update(['status' => Storefront::STATUS_DRAFT]);

        return $this->payload($s);
    }

    /** Bookings of this storefront across weddings, newest first: what the client accepted and how to reach them. */
    public function bookings(Request $request): JsonResponse
    {
        $s = $this->storefront($request);
        $list = Booking::withoutGlobalScope('wedding')->where('storefront_id', $s->id)
            ->with(['acceptance' => fn ($q) => $q->withoutGlobalScope('wedding')])->latest('id')->get();

        return response()->json(['data' => $list->map(fn (Booking $b) => [
            'id' => $b->id, 'status' => $b->status, 'price' => $b->price, 'guests' => $b->guests, 'package' => $b->package,
            'event_date' => $b->event_date?->toDateString(), 'delivery_date' => $b->delivery_date?->toDateString(),
            'notes' => $b->notes, 'vendor_note' => $b->vendor_note,
            'client' => $b->acceptance?->terms_snapshot['client'] ?? null,
            'service' => $b->acceptance?->terms_snapshot['service']['name'] ?? null,
            'space' => $b->acceptance?->terms_snapshot['space']['name'] ?? null,
            'event' => $b->acceptance?->terms_snapshot['booking']['event'] ?? null,
            'terms_version' => $b->acceptance?->terms_snapshot['terms']['version'] ?? null,
            'accepted_at' => $b->acceptance?->created_at?->toIso8601String(),
        ])->values()]);
    }

    public function agreement(Request $request, int $booking, BookingService $service): \Illuminate\Http\Response
    {
        $b = $this->booking($request, $booking);
        $acceptance = TermsAcceptance::withoutGlobalScope('wedding')->where('booking_id', $b->id)->where('decision', 'accepted')->firstOrFail();

        return response($service->pdf($acceptance), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => "attachment; filename=\"booking-{$b->id}-agreement.pdf\"",
        ]);
    }

    /** The vendor confirms or declines a booking, with an optional note to the client. */
    public function answer(Request $request, int $booking): JsonResponse
    {
        $b = $this->booking($request, $booking);
        $data = $request->validate(['decision' => ['required', Rule::in(['confirm', 'decline'])], 'note' => 'nullable|string|max:1000']);
        abort_unless($b->status === Booking::ACCEPTED, 422, 'This booking has already been answered.');
        $b->forceFill([
            'status' => $data['decision'] === 'confirm' ? Booking::CONFIRMED : Booking::DECLINED,
            'vendor_note' => $data['note'] ?? null,
            'vendor_responded_at' => now(),
        ])->save();

        return $this->bookings($request);
    }

    private function booking(Request $request, int $id): Booking
    {
        $s = $this->storefront($request);

        return Booking::withoutGlobalScope('wedding')->where('storefront_id', $s->id)->findOrFail($id);
    }

    private function payload(Storefront $s): JsonResponse
    {
        return response()->json(['data' => $this->present->owner($s->fresh())]);
    }

    /** The signed-in person's vendor account's storefront (made on first visit). */
    public static function storefrontFor($user): ?Storefront
    {
        $account = $user->accounts()->where('type', Account::TYPE_VENDOR)->orderBy('accounts.id')->first();
        if (! $account) {
            return null;
        }

        return Storefront::firstOrCreate(['account_id' => $account->id], [
            'slug' => Storefront::uniqueSlug($account->name),
            'trading_name' => $account->name,
            'email' => $user->email,
        ]);
    }

    private function storefront(Request $request): Storefront
    {
        $s = self::storefrontFor($request->user());
        abort_unless($s, 404, 'This sign-in has no vendor account.');

        return $s;
    }
}
