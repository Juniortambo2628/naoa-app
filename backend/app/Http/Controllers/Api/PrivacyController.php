<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\ErasureRequested;
use App\Models\Document;
use App\Models\Guest;
use App\Services\Privacy\Retention;
use App\Tenancy\CurrentWedding;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;
use Okjt\Kit\Privacy\ErasureRequest;
use Okjt\Kit\Privacy\Privacy;

/**
 * Privacy for the current wedding (plan §4.11): when guests' details and
 * financial records will be cleared, deleting uploaded files while keeping
 * what was read from them, and requests from people to delete their data
 * (14 days to complete). Owners only, except the public request form.
 *
 * The requests are the OKJT kit's (Okjt\Kit\Privacy\ErasureRequest, per
 * wedding; erasing runs GuestErasureEraser). What stays here: matching a
 * request to a guest, and emailing the wedding's owners about it.
 * Kit candidate: notifying a workspace's owners, and matching a request to a
 * project record, as options of the kit's own PrivacyController::request.
 */
class PrivacyController extends Controller
{
    public function __construct(private Retention $retention, private Privacy $privacy) {}

    public function show(): JsonResponse
    {
        $wedding = CurrentWedding::get();
        $withFiles = Document::whereNull('file_deleted_at');

        return response()->json(['data' => $this->retention->summary($wedding) + [
            'documents' => [
                'with_files' => (clone $withFiles)->count(),
                'deletable' => (clone $withFiles)->whereIn('status', Document::FINISHED_STATUSES)->count(),
                'size' => (int) (clone $withFiles)->sum('size'),
            ],
            'erasure_days' => (int) config('naoa.retention.erasure_days'),
            'erasure_requests' => $this->presentRequests(ErasureRequest::query()->latest('id')->get()),
        ]]);
    }

    /** One tap: delete every uploaded file that has been dealt with; the bills, payments and schedules stay. */
    public function deleteDocumentFiles(): JsonResponse
    {
        $count = $this->retention->deleteDocumentFiles(Document::whereNull('file_deleted_at')->whereIn('status', Document::FINISHED_STATUSES)->get());

        return response()->json(['data' => ['deleted' => $count], 'message' => $count ? "{$count} ".($count === 1 ? 'file' : 'files').' deleted' : 'No files to delete']);
    }

    public function deleteDocumentFile(Document $document): JsonResponse
    {
        abort_unless(in_array($document->status, Document::FINISHED_STATUSES, true), 422, 'Finish reviewing this document first.');
        $this->retention->deleteDocumentFiles([$document]);

        return response()->json(['data' => ['deleted' => 1]]);
    }

    /** Someone asks, from the wedding website, for their data to be deleted. */
    public function request(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => 'required|string|max:120',
            'email' => 'nullable|email|max:191|required_without:phone',
            'phone' => 'nullable|string|max:50|required_without:email',
            'details' => 'nullable|string|max:2000',
        ]);
        $erasure = ErasureRequest::create($data + [
            'subject_id' => $this->matchGuest($data['email'] ?? null, $data['phone'] ?? null),
        ]);

        $wedding = CurrentWedding::get();
        foreach ($wedding->members()->wherePivot('role', 'owner')->pluck('email')->filter() as $email) {
            try {
                Mail::to($email)->send(new ErasureRequested($wedding, $erasure));
            } catch (\Throwable $e) {
                Log::warning('Erasure request email failed', ['request' => $erasure->id, 'error' => $e->getMessage()]);
            }
        }

        return response()->json(['data' => ['received' => true, 'due_at' => $erasure->due_at->toDateString()]], 201);
    }

    /** The couple records a request they received another way (a phone call, a message). */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => 'required|string|max:120',
            'email' => 'nullable|email|max:191',
            'phone' => 'nullable|string|max:50',
            'guest_id' => ['nullable', 'integer', Rule::exists('guests', 'id')->where('wedding_id', CurrentWedding::id())],
            'details' => 'nullable|string|max:2000',
        ]);
        $guestId = $data['guest_id'] ?? $this->matchGuest($data['email'] ?? null, $data['phone'] ?? null);
        unset($data['guest_id']);
        $erasure = ErasureRequest::create($data + ['subject_id' => $guestId]);

        return response()->json(['data' => $this->presentRequests(collect([$erasure]))[0]], 201);
    }

    /** Erase now (optionally naming the guest record) or decline with a reason the person will be given. */
    public function complete(Request $request, string $erasureRequest): JsonResponse
    {
        $erasure = ErasureRequest::findOrFail($erasureRequest);
        abort_unless($erasure->isOpen(), 422, 'This request has already been dealt with.');
        $data = $request->validate([
            'action' => ['required', Rule::in(['erase', 'decline'])],
            'guest_id' => ['nullable', 'integer', Rule::exists('guests', 'id')->where('wedding_id', CurrentWedding::id())],
            'outcome' => 'nullable|string|max:1000|required_if:action,decline',
        ]);

        if ($data['action'] === 'erase') {
            if (! empty($data['guest_id'])) {
                $erasure->subject_id = (string) $data['guest_id'];
            }
            $this->privacy->erase($erasure, $request->user()->id, $data['outcome'] ?? null);
        } else {
            $this->privacy->decline($erasure, $data['outcome'], $request->user()->id);
        }
        config('okjt.console.audit_model')::recordAbout($data['action'] === 'erase' ? 'privacy.erased' : 'privacy.declined', 'erasure_request', '#'.$erasure->id);

        return response()->json(['data' => $this->presentRequests(collect([$erasure->fresh()]))[0]]);
    }

    /** The kit's shape, plus the matched guest ({id, name}) the page shows. */
    private function presentRequests($requests): array
    {
        $guests = Guest::query()->whereIn('id', $requests->pluck('subject_id')->filter()->map(fn ($id) => (int) $id))->pluck('name', 'id');

        return $requests->map(function (ErasureRequest $r) use ($guests) {
            $guestId = $r->subject_id !== null ? (int) $r->subject_id : null;

            return $r->present() + ['guest' => $guestId && isset($guests[$guestId]) ? ['id' => $guestId, 'name' => $guests[$guestId]] : null];
        })->values()->all();
    }

    /** The guest with this email or phone, when exactly one matches. */
    private function matchGuest(?string $email, ?string $phone): ?int
    {
        $query = Guest::query()->where(fn ($q) => $q
            ->when($email, fn ($w) => $w->orWhere('email', $email))
            ->when($phone, fn ($w) => $w->orWhere('phone', $phone)));
        if (! $email && ! $phone) {
            return null;
        }
        $ids = $query->pluck('id');

        return $ids->count() === 1 ? $ids->first() : null;
    }
}
