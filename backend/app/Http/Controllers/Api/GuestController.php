<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\GuestLimitExceededException;
use App\Http\Controllers\Controller;
use App\Http\Resources\GuestResource;
use App\Models\Guest;
use App\Models\Invitation;
use App\Services\BackupService;
use App\Services\GuestImportService;
use App\Services\GuestMergeService;
use App\Services\GuestService;
use App\Services\InvitationService;
use App\Support\GuestLimit;
use App\Support\RsvpReminder;
use App\Tenancy\CurrentWedding;
use App\Traits\ApiResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class GuestController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly GuestImportService $importService
    ) {}

    /**
     * Get shared validation rules for guest create/update.
     */
    private function guestValidationRules(?Guest $guest = null): array
    {
        $uniqueEmail = ['nullable', 'email', CurrentWedding::unique('guests', 'email', $guest?->id)];

        return [
            'name' => 'required|string|max:255',
            'email' => $uniqueEmail,
            'phone' => 'nullable|string|max:20',
            'group' => 'nullable|string|max:50',
            'plus_ones_allowed' => 'integer|min:0|max:10',
            'invitation_via' => 'nullable|string|in:whatsapp,email',
            'rsvp_status' => 'sometimes|string|in:pending,confirmed,declined',
            'rsvp_message' => 'nullable|string|max:1000',
            'dietary_notes' => 'nullable|string|max:1000',
            'plus_ones_data' => 'nullable|array',
            'plus_ones_data.*.id' => 'nullable|integer',
            'plus_ones_data.*.name' => 'required_with:plus_ones_data|string|max:255',
            'plus_ones_data.*.email' => 'nullable|email',
        ];
    }

    /**
     * Get all guests (admin only)
     */
    public function index(Request $request)
    {
        // Only show primary guests (not plus-ones) with their plus ones included
        /** @var \Illuminate\Database\Eloquent\Builder $query */
        $query = Guest::with(['invitation', 'parentGuest', 'plusOnes.invitation', 'eventGuests.event']);

        // Filter by group
        if ($request->has('group')) {
            $query->where('group', Guest::normalizeGroup($request->group));
        }

        // Filter by RSVP status
        if ($request->has('status')) {
            if ($request->status === 'attending' || $request->status === 'confirmed') {
                $query->where('rsvp_status', 'confirmed');
            } elseif ($request->status === 'declined') {
                $query->where('rsvp_status', 'declined');
            } elseif ($request->status === 'pending') {
                $query->where('rsvp_status', 'pending');
            }
        }

        // Search
        if ($request->has('search')) {
            $search = $request->search;
            $query->where(function (\Illuminate\Database\Eloquent\Builder $q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            });
        }

        return GuestResource::collection($query->latest()->get());
    }

    /**
     * Get guest by unique code (public)
     */
    public function getByCode(string $code)
    {
        $guest = Guest::with(['invitation', 'plusOnes', 'table.guests'])
            ->where('unique_code', strtoupper($code))
            ->first();

        if (! $guest) {
            return $this->notFoundResponse('Guest not found');
        }

        // Update invitation opened status
        /** @var \App\Models\Invitation|null $invitation */
        $invitation = $guest->invitation;
        if ($invitation) {
            $invitation->update([
                'status' => 'opened',
                'opened_at' => now(),
            ]);
        }

        $guest->setAttribute('invited_events', self::invitedEvents($guest));
        $guest->setAttribute('reminder', app(RsvpReminder::class)->forGuest($guest));

        return $this->successResponse($guest);
    }

    /**
     * "Remind me" (public): a guest who hasn't answered gives their own email
     * address or WhatsApp number and says yes to one reminder. Nothing given
     * takes it off.
     */
    public function remindMe(Request $request, string $code, RsvpReminder $reminder)
    {
        $guest = Guest::where('unique_code', strtoupper($code))->first();
        if (! $guest) {
            return $this->notFoundResponse('Guest not found');
        }
        if (blank($request->input('contact')) && ! $request->has('via')) {
            $reminder->forget($guest);

            return $this->successResponse($reminder->forGuest($guest), 'Your reminder is off');
        }
        if (! $reminder->forGuest($guest)['open'] || ! RsvpReminder::weddingIsOpen()) {
            return $this->errorResponse('Reminders aren’t open for this invitation.', 422);
        }
        $data = $request->validate([
            'via' => ['required', \Illuminate\Validation\Rule::in($reminder->ways())],
            'contact' => $request->input('via') === RsvpReminder::EMAIL ? 'required|string|email|max:255' : ['required', 'string', 'max:30', function ($attribute, $value, $fail) {
                if (! RsvpReminder::number($value)) {
                    $fail('Check the number. From outside Kenya, start with + and your country code.');
                }
            }],
            'agree' => 'accepted',
        ], ['contact.email' => 'Check the email address.', 'agree.accepted' => 'Tick this to get your reminder.']);
        $reminder->ask($guest, $data['via'], $data['via'] === RsvpReminder::EMAIL ? $data['contact'] : RsvpReminder::number($data['contact']));

        return $this->successResponse($reminder->forGuest($guest), 'We’ll remind you');
    }

    /**
     * The events a guest is invited to, as the guest site shows them: the
     * details, whether there's a design, and the guest's answer.
     */
    public static function invitedEvents(Guest $guest): array
    {
        $rows = $guest->eventGuests()->with('event')->get()->filter(fn ($row) => $row->event);

        return $rows->sortBy(fn ($row) => [$row->event->event_date?->timestamp ?? PHP_INT_MAX, $row->event->sequence])
            ->map(fn ($row) => [
                'id' => $row->event->id,
                'name' => $row->event->name,
                'is_main' => $row->event->is_main,
                'event_date' => $row->event->event_date?->toDateString(),
                'event_time' => $row->event->event_time?->format('H:i'),
                'venue' => $row->event->venue,
                'hosted_at' => $row->event->hosted_at,
                'description' => $row->event->description,
                'dress_code' => $row->event->dress_code,
                'bring' => $row->event->bring ?? [],
                'has_design' => (bool) $row->event->design('invitation'),
                'attendance' => \Illuminate\Support\Arr::except($guest->attendanceFor($row->event, $row), ['table_id', 'checked_in_at']),
            ])->values()->all();
    }

    /**
     * One event's invitation for a guest (public): the event, its design and
     * the guest's answer. Opening it marks that invitation opened.
     */
    public function eventInvitation(string $code, \App\Models\Event $event)
    {
        $guest = Guest::where('unique_code', strtoupper($code))->first();
        if (! $guest || ! $guest->isInvitedTo($event)) {
            return $this->notFoundResponse('Invitation not found');
        }

        $invitation = $guest->invitationFor($event);
        if ($invitation && in_array($invitation->status, ['pending', 'sent'], true)) {
            $invitation->update(['status' => 'opened', 'opened_at' => now()]);
        }

        $details = collect(self::invitedEvents($guest))->firstWhere('id', $event->id);

        return $this->successResponse([
            'guest' => ['name' => $guest->name, 'unique_code' => $guest->unique_code],
            'event' => $details,
            'design' => $event->design('invitation'),
        ]);
    }

    /**
     * Update guest location (public - guest self-reporting)
     */
    public function updateLocation(Request $request, string $code)
    {
        $guest = Guest::where('unique_code', strtoupper($code))->first();

        if (! $guest) {
            return $this->notFoundResponse('Guest not found');
        }

        $request->validate([
            'location_zone' => 'nullable|string|max:100',
            'location_lat' => 'nullable|numeric|between:-90,90',
            'location_lng' => 'nullable|numeric|between:-180,180',
        ]);

        $guest->update([
            'location_zone' => $request->location_zone,
            'location_lat' => $request->location_lat,
            'location_lng' => $request->location_lng,
            'location_updated_at' => now(),
        ]);

        return $this->successResponse([
            'location_zone' => $guest->location_zone,
            'location_lat' => $guest->location_lat,
            'location_lng' => $guest->location_lng,
            'location_updated_at' => $guest->location_updated_at,
        ], 'Location updated');
    }

    /**
     * Get all guests with locations (for live map - admin)
     */
    public function getLocations()
    {
        $guests = Guest::whereNotNull('location_updated_at')
            ->where('location_updated_at', '>=', now()->subHours(24))
            ->get()
            ->map(function ($guest) {
                return [
                    'id' => $guest->id,
                    'name' => $guest->name,
                    'group' => $guest->group,
                    'location_zone' => $guest->location_zone,
                    'location_lat' => $guest->location_lat,
                    'location_lng' => $guest->location_lng,
                    'location_updated_at' => $guest->location_updated_at?->toISOString(),
                    'table_name' => $guest->table?->name,
                ];
            });

        return $this->successResponse($guests);
    }

    /**
     * Submit RSVP response (public)
     */
    public function submitRsvp(Request $request, string $code, GuestService $guestService)
    {
        $request->validate([
            'plus_ones_count' => 'integer|min:0',
            'message' => 'nullable|string|max:1000',
            'song_request' => 'nullable|string|max:2000',
            'song_artist' => 'nullable|string|max:200',
            // One answer per event; the main event's answer can also come as `attending`.
            'responses' => 'nullable|array|max:50',
            'responses.*.event_id' => 'required|integer',
            'responses.*.attending' => 'required|boolean',
            'responses.*.message' => 'nullable|string|max:1000',
        ]);

        $guest = Guest::where('unique_code', strtoupper($code))->first();

        if (! $guest) {
            return $this->notFoundResponse('Guest not found');
        }

        $data = $request->all();
        $responses = collect($request->input('responses', []));
        $invited = $guest->events()->pluck('events.id')->all();
        if ($responses->contains(fn ($r) => ! in_array((int) $r['event_id'], $invited, true))) {
            return $this->errorResponse('You can only answer for the events you are invited to.', 422);
        }

        $mainId = \App\Models\Event::main()->id;
        $mainAnswer = $responses->firstWhere('event_id', $mainId);
        if (! array_key_exists('attending', $data) && $mainAnswer) {
            $data['attending'] = (bool) $mainAnswer['attending'];
            $data['message'] ??= $mainAnswer['message'] ?? null;
        }

        $others = $responses->reject(fn ($r) => (int) $r['event_id'] === $mainId)->values()->all();
        if ($others) {
            $guestService->submitEventResponses($guest, $others);
        }
        if (! array_key_exists('attending', $data)) {
            return $this->successResponse([
                'guest' => new GuestResource($guest->fresh()),
                'invited_events' => self::invitedEvents($guest->fresh()),
            ], 'Thank you — your answers are saved');
        }

        $result = $guestService->submitRsvp($guest, $data);

        if (! $result['success']) {
            return $this->errorResponse($result['message'], 500, ['error' => $result['error']]);
        }

        return $this->successResponse([
            'guest' => new GuestResource($guest->fresh()),
            'invited_events' => self::invitedEvents($guest->fresh()),
        ], $result['message']);
    }

    /**
     * Mark an invitation as sent via WhatsApp
     */
    public function markWhatsappSent(Request $request, Guest $guest, InvitationService $invitationService)
    {
        // Optionally store the generated invitation PDF so the WhatsApp message
        // can link to the actual card, not just the invitation page.
        $pdfUrl = null;
        $pdfData = $request->input('pdf_data');
        if ($pdfData && str_contains($pdfData, 'base64')) {
            try {
                $pdfUrl = $invitationService->savePublicPdf($pdfData, $guest);
            } catch (\Exception $e) {
                Log::error('Failed to save WhatsApp invitation PDF: '.$e->getMessage());
            }
        }

        $event = InvitationController::eventFrom($request);
        if (! $guest->isInvitedTo($event)) {
            return $this->errorResponse("{$guest->name} isn't on the guest list for {$event->name}", 422);
        }
        $invitation = $guest->createPendingInvitation($event);
        $invitation->update(['status' => 'sent', 'sent_at' => now()]);

        return $this->successResponse([
            'invitation' => $invitation,
            'pdf_url' => $pdfUrl,
        ], 'Invitation marked as sent via WhatsApp');
    }

    /**
     * Undo "sent via WhatsApp" (e.g. ticked by mistake on the WhatsApp checklist).
     * Invitations already opened or responded to are left untouched.
     */
    public function unmarkWhatsappSent(Request $request, Guest $guest)
    {
        $invitation = $guest->invitationFor(InvitationController::eventFrom($request));

        if ($invitation && $invitation->status === 'sent') {
            $invitation->update(['status' => 'pending', 'sent_at' => null]);
        }

        return $this->successResponse([
            'invitation' => $invitation?->fresh(),
        ], 'WhatsApp invitation unmarked');
    }

    /**
     * Create a new guest (admin only)
     */
    public function store(Request $request)
    {
        $request->validate($this->guestValidationRules());

        // The guest and each named plus-one is a record that counts towards the limit.
        GuestLimit::ensureCanAdd(1 + collect($request->input('plus_ones_data', []))
            ->filter(fn ($po) => ! empty($po['name']))
            ->count());

        $guest = Guest::create($request->only([
            'name', 'email', 'phone', 'group', 'plus_ones_allowed', 'invitation_via',
        ]));

        // Create pending invitation for primary guest
        Invitation::create([
            'guest_id' => $guest->id,
            'status' => 'pending',
        ]);

        // Create plus one guest records if provided
        if ($request->has('plus_ones_data') && is_array($request->plus_ones_data)) {
            foreach ($request->plus_ones_data as $plusOneData) {
                if (! empty($plusOneData['name'])) {
                    $plusOne = Guest::create([
                        'name' => $plusOneData['name'],
                        'email' => $plusOneData['email'] ?? null,
                        'group' => $guest->group,
                        'parent_guest_id' => $guest->id,
                        'plus_ones_allowed' => 0,
                    ]);

                    // Create invitation for plus one
                    Invitation::create([
                        'guest_id' => $plusOne->id,
                        'status' => 'pending',
                    ]);
                }
            }
        }

        return $this->createdResponse($guest->load(['invitation', 'plusOnes.invitation']));
    }

    /**
     * Update a guest (admin only)
     */
    public function update(Request $request, Guest $guest)
    {
        $request->validate($this->guestValidationRules($guest));

        // New plus-ones (named, no id yet) count towards the limit.
        GuestLimit::ensureCanAdd(collect($request->input('plus_ones_data', []))
            ->filter(fn ($po) => ! empty($po['name']) && empty($po['id']))
            ->count());

        $guest->update($request->only([
            'name', 'email', 'phone', 'group', 'plus_ones_allowed', 'invitation_via',
            'rsvp_status', 'rsvp_message', 'dietary_notes',
        ]));

        // Sync plus ones if provided
        if ($request->has('plus_ones_data')) {
            $existingIds = [];

            foreach ($request->plus_ones_data as $plusOneData) {
                if (! empty($plusOneData['name'])) {
                    if (! empty($plusOneData['id'])) {
                        // Update existing plus one
                        $plusOne = Guest::find($plusOneData['id']);
                        if ($plusOne && $plusOne->parent_guest_id === $guest->id) {
                            $plusOne->update([
                                'name' => $plusOneData['name'],
                                'email' => $plusOneData['email'] ?? null,
                            ]);
                            $existingIds[] = $plusOne->id;
                        }
                    } else {
                        // Create new plus one
                        $plusOne = Guest::create([
                            'name' => $plusOneData['name'],
                            'email' => $plusOneData['email'] ?? null,
                            'group' => $guest->group,
                            'parent_guest_id' => $guest->id,
                            'plus_ones_allowed' => 0,
                        ]);

                        Invitation::create([
                            'guest_id' => $plusOne->id,
                            'status' => 'pending',
                        ]);

                        $existingIds[] = $plusOne->id;
                    }
                }
            }

            // Remove plus ones that are no longer in the list
            $guest->plusOnes()->whereNotIn('id', $existingIds)->delete();
        }

        return $this->successResponse($guest->load(['invitation', 'plusOnes.invitation']));
    }

    /**
     * Delete a guest (admin only)
     */
    public function destroy(Guest $guest)
    {
        $guest->delete();

        return $this->deletedResponse('Guest deleted successfully');
    }

    /**
     * Delete several guests at once (admin only). Soft deletes, so they can be restored.
     */
    public function bulkDestroy(Request $request)
    {
        $validated = $request->validate([
            'ids' => 'required|array|min:1',
            'ids.*' => ['integer', CurrentWedding::exists('guests')],
        ]);

        $count = Guest::whereIn('id', $validated['ids'])->get()->each->delete()->count();

        return $this->successResponse(['deleted' => $count], "{$count} guests deleted");
    }

    /**
     * Undo deletes: restore soft-deleted guests (admin only).
     */
    public function restore(Request $request)
    {
        $validated = $request->validate([
            'ids' => 'required|array|min:1',
            'ids.*' => 'integer',
        ]);

        $trashed = Guest::onlyTrashed()->whereIn('id', $validated['ids'])->get();
        GuestLimit::ensureCanAdd($trashed->count());

        $count = $trashed->each->restore()->count();

        return $this->successResponse(['restored' => $count], "{$count} guests restored");
    }

    /**
     * Get statistics (admin only)
     */
    public function statistics()
    {
        // The wedding day's list; every event's own counts are in `events`.
        $main = \App\Models\Event::main();
        $total = Guest::invitedTo($main)->count();
        $attending = Guest::invitedTo($main)->where('rsvp_status', 'confirmed')->count();
        $declined = Guest::invitedTo($main)->where('rsvp_status', 'declined')->count();
        $pending = Guest::invitedTo($main)->where('rsvp_status', 'pending')->count();

        // Accurate headcount: Every record in Guest table that is 'confirmed'
        // This includes primary guests and their plus-ones if they have separate records
        $totalGuests = $attending;

        $recent = Guest::where('rsvp_status', '!=', 'pending')
            ->latest('updated_at')
            ->limit(5)
            ->get()
            ->map(function ($g) {
                return [
                    'name' => $g->name,
                    'attending' => $g->rsvp_status === 'confirmed',
                    'updated_at' => $g->updated_at,
                ];
            });

        return $this->successResponse([
            'total' => $total,
            'guest_limit' => GuestLimit::limit(),
            'attending' => $attending,
            'declined' => $declined,
            'pending' => $pending,
            'total_guests' => $totalGuests,
            'recent' => $recent,
            'events' => self::eventCounts(),
        ]);
    }

    /** Every event with its invited / confirmed / declined / pending / checked-in counts. */
    public static function eventCounts(): array
    {
        return \App\Models\Event::orderBy('event_date')->orderBy('sequence')->get()
            ->map(fn ($event) => [
                'id' => $event->id,
                'name' => $event->name,
                'is_main' => $event->is_main,
                'event_date' => $event->event_date?->toDateString(),
            ] + $event->counts())->all();
    }

    /**
     * Import guests from Excel (admin only)
     */
    public function import(Request $request)
    {
        $request->validate([
            'file' => 'required|mimes:xlsx,xls,csv|max:10240', // Max 10MB
        ]);

        try {
            $this->importService->import($request->file('file'));

            return $this->successResponse(null, 'Guests imported successfully');
        } catch (GuestLimitExceededException $e) {
            throw $e;
        } catch (\Exception $e) {
            Log::error('Guest Import Error: '.$e->getMessage());
            Log::error($e->getTraceAsString());

            return $this->errorResponse('Failed to import guests', 500, ['error' => $e->getMessage()]);
        }
    }

    /**
     * Validate import and find conflicts
     */
    public function validateImport(Request $request)
    {
        $request->validate([
            'file' => 'required|mimes:xlsx,xls,csv|max:10240',
        ]);

        try {
            return $this->successResponse($this->importService->validateImport($request->file('file')));
        } catch (\Exception $e) {
            return $this->errorResponse('Validation failed', 500, ['error' => $e->getMessage()]);
        }
    }

    /**
     * Finalize import with resolutions
     */
    public function importConfirm(Request $request)
    {
        $request->validate([
            'valid' => 'array',
            'conflicts' => 'array',
        ]);

        app(BackupService::class)->snapshot('pre-import');

        try {
            $results = $this->importService->confirmImport(
                $request->input('valid', []),
                $request->input('conflicts', [])
            );

            return $this->successResponse($results, 'Import completed');
        } catch (GuestLimitExceededException $e) {
            throw $e;
        } catch (\Exception $e) {
            return $this->errorResponse('Import failed', 500, ['error' => $e->getMessage()]);
        }
    }

    /**
     * Bulk update guests (admin only)
     */
    public function bulkUpdate(Request $request)
    {
        $request->validate([
            'ids' => 'required|array',
            'ids.*' => [CurrentWedding::exists('guests')],
            'data' => 'required|array',
            'data.rsvp_status' => 'sometimes|string|in:pending,confirmed,declined',
        ]);

        $ids = $request->ids;
        $data = $request->data;

        // Only allow updating specific fields in bulk for safety
        $allowedFields = ['group', 'invitation_via', 'rsvp_status', 'plus_ones_allowed', 'rsvp_message', 'dietary_notes'];
        $updateData = array_intersect_key($data, array_flip($allowedFields));
        if (array_key_exists('group', $updateData)) {
            $updateData['group'] = Guest::normalizeGroup($updateData['group']); // query-builder update skips the mutator
        }

        if (empty($updateData)) {
            return $this->errorResponse('No valid fields provided for update', 400);
        }

        Guest::whereIn('id', $ids)->update($updateData);

        return $this->successResponse(null, count($ids).' guests updated successfully');
    }

    /**
     * List groups of guests that look like the same person (admin only)
     */
    public function duplicates(GuestMergeService $mergeService)
    {
        $groups = collect($mergeService->findDuplicateGroups())->map(fn ($group) => [
            'reasons' => $group['reasons'],
            'guests' => GuestResource::collection($group['guests'])->resolve(),
        ]);

        return $this->successResponse([
            'groups' => $groups,
            'duplicate_count' => $groups->sum(fn ($g) => count($g['guests']) - 1),
        ]);
    }

    /**
     * Merge duplicate guest records into one (admin only)
     */
    public function merge(Request $request, GuestMergeService $mergeService)
    {
        $validated = $request->validate([
            'keep_id' => ['required', 'integer', CurrentWedding::exists('guests')],
            'merge_ids' => 'required|array|min:1',
            'merge_ids.*' => ['integer', 'distinct', CurrentWedding::exists('guests'), 'different:keep_id'],
        ]);

        app(BackupService::class)->snapshot('pre-merge');

        try {
            $guest = $mergeService->merge(Guest::findOrFail($validated['keep_id']), $validated['merge_ids']);
        } catch (\InvalidArgumentException $e) {
            return $this->errorResponse($e->getMessage(), 422);
        }

        $count = count($validated['merge_ids']);

        return $this->successResponse(
            new GuestResource($guest),
            "Merged {$count} duplicate ".($count === 1 ? 'record' : 'records')." into {$guest->name}."
        );
    }

    /**
     * Reset a single guest's RSVP status (admin only)
     */
    public function resetRsvp(Guest $guest)
    {
        $guest->update([
            'rsvp_status' => 'pending',
            'rsvp_message' => null,
            'dietary_notes' => null,
        ]);

        // Reset all plus ones too
        $guest->plusOnes()->update([
            'rsvp_status' => 'pending',
            'dietary_notes' => null,
        ]);

        return $this->successResponse([
            'guest' => new GuestResource($guest->fresh(['invitation', 'plusOnes'])),
        ], 'RSVP reset successfully for '.$guest->name.' and their plus ones.');
    }

    /**
     * Bulk resend confirmation emails (admin only)
     */
    public function resendConfirmationBulk(Request $request)
    {
        $request->validate([
            'ids' => 'required|array',
            'ids.*' => [CurrentWedding::exists('guests')],
        ]);

        $guests = Guest::whereIn('id', $request->ids)->get();
        $count = 0;

        foreach ($guests as $guest) {
            if ($guest->email && $guest->rsvp_status !== 'pending') {
                try {
                    $isAttending = $guest->rsvp_status === 'confirmed';
                    \Illuminate\Support\Facades\Mail::to($guest->email)->send(new \App\Mail\RSVPConfirmation($guest, $isAttending));
                    $count++;
                } catch (\Exception $e) {
                    \Illuminate\Support\Facades\Log::warning('Resend RSVP confirmation failed for '.$guest->name.': '.$e->getMessage());
                }
            }
        }

        return $this->successResponse(null, "Confirmation emails sent to {$count} guests.");
    }
}
