<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Jobs\ReadDocument;
use App\Models\Bill;
use App\Models\BudgetItem;
use App\Models\Document;
use App\Models\DocumentExtraction;
use App\Models\Vendor;
use App\Services\Documents\ContractApplier;
use App\Services\Documents\DocumentApplier;
use App\Services\Documents\DocumentMatcher;
use App\Services\Documents\ExtractionChecks;
use App\Services\Documents\FieldNormaliser;
use App\Services\Documents\PaymentApplier;
use App\Services\Plan\PlanApplier;
use App\Tenancy\CurrentWedding;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Upload paperwork (quotes, invoices, receipts), follow it through reading,
 * review what Naoa found, and confirm it into the budget, or reject it.
 * A file uploaded twice is recognised and not read again.
 */
class DocumentController extends Controller
{
    use ApiResponse;

    public function index(): JsonResponse
    {
        $documents = Document::with('extraction')->latest('id')->limit(100)->get();

        return $this->successResponse($documents->map(fn (Document $d) => $this->present($d)));
    }

    public function show(Document $document): JsonResponse
    {
        return $this->successResponse($this->present($document->load('extraction', 'bill.lines')));
    }

    /** Upload one or more files; each is queued for reading unless it was uploaded before. */
    public function store(Request $request): JsonResponse
    {
        $request->validate([
            'files' => 'required|array|min:1|max:10',
            'files.*' => ['file', 'max:20480', 'mimetypes:'.implode(',', Document::MIMES)],
        ]);

        $created = [];
        foreach ($request->file('files') as $file) {
            $hash = hash_file('sha256', $file->getRealPath());
            $original = Document::where('sha256', $hash)->whereNotIn('status', ['rejected', 'duplicate'])->oldest('id')->first();

            if ($original) {
                $created[] = Document::create([
                    'uploaded_by' => $request->user()->id, 'disk' => $original->disk, 'path' => $original->path,
                    'original_name' => $file->getClientOriginalName(), 'mime' => $original->mime,
                    'size' => $file->getSize(), 'sha256' => $hash, 'status' => 'duplicate',
                    'stage' => 'ready', 'duplicate_of_id' => $original->id,
                    'error' => 'You uploaded this file before ('.$original->original_name.').',
                ]);

                continue;
            }

            $document = Document::create([
                'uploaded_by' => $request->user()->id,
                'disk' => 'local',
                'path' => $file->store(CurrentWedding::folder('documents'), 'local'),
                'original_name' => $file->getClientOriginalName(),
                'mime' => $file->getMimeType(),
                'size' => $file->getSize(),
                'sha256' => $hash,
                'status' => 'queued',
                'stage' => 'uploaded',
                'stage_log' => [['stage' => 'uploaded', 'at' => now()->toIso8601String()]],
            ]);
            ReadDocument::dispatch($document->id, CurrentWedding::id());
            $created[] = $document->fresh('extraction');
        }

        return $this->createdResponse(array_map(fn (Document $d) => $this->present($d), $created), 'Uploaded');
    }

    /** The original file, for the review screen. */
    public function file(Document $document): StreamedResponse
    {
        abort_if($document->file_deleted_at !== null, 410, 'This file was deleted to protect the people named in it; what Naoa read from it is kept.');

        return Storage::disk($document->disk)->response($document->path, $document->original_name, [
            'Content-Type' => $document->mime,
            'Content-Disposition' => 'inline; filename="'.addslashes($document->original_name).'"',
        ]);
    }

    /** Read again after a failure. */
    public function retry(Document $document): JsonResponse
    {
        if ($document->status !== 'failed') {
            return $this->errorResponse('Only documents that couldn’t be read can be retried.', 422);
        }
        $document->forceFill(['status' => 'queued', 'error' => null])->save();
        $document->enterStage('uploaded');
        ReadDocument::dispatch($document->id, CurrentWedding::id());

        return $this->successResponse($this->present($document->fresh('extraction')));
    }

    /**
     * Confirm what was read (edited if need be) and apply it. Fields may be
     * typed in by hand when reading failed; decisions default to the matches
     * Naoa proposed.
     */
    public function confirm(Request $request, Document $document, DocumentApplier $applier, ContractApplier $contracts, PaymentApplier $payments, ExtractionChecks $checks, DocumentMatcher $matcher): JsonResponse
    {
        if (! in_array($document->status, ['needs_review', 'failed'], true)) {
            return $this->errorResponse('This document has already been dealt with.', 422);
        }

        $ownItem = Rule::exists(BudgetItem::class, 'id')->where('wedding_id', CurrentWedding::id());
        $validated = $request->validate([
            'fields' => 'sometimes|array',
            'fields.vendor.name' => 'required_with:fields|nullable|string|max:255',
            'fields.lines' => 'sometimes|array|max:200',
            'fields.lines.*.description' => 'required|string|max:255',
            'fields.lines.*.amount' => 'required|numeric',
            'fields.total' => 'nullable|numeric|min:0|max:9999999999',
            'fields.deposit_paid' => 'nullable|numeric|min:0|max:9999999999',
            'fields.balance' => 'nullable|numeric|max:9999999999',
            'fields.category' => ['nullable', Rule::in(BudgetItem::CATEGORIES)],
            'fields.contract' => 'sometimes|array',
            'fields.contract.value' => 'nullable|numeric|min:0|max:9999999999',
            'fields.contract.stages' => 'sometimes|array|max:20',
            'fields.contract.stages.*.label' => 'required|string|max:255',
            'fields.contract.deadlines' => 'sometimes|array|max:30',
            'fields.payment' => 'sometimes|array',
            'fields.payment.amount' => 'nullable|numeric|min:0.01|max:9999999999',
            'fields.payment_terms' => 'sometimes|array|max:20',
            'vendor_id' => ['nullable', 'integer', Rule::exists(Vendor::class, 'id')->where('wedding_id', CurrentWedding::id())],
            'budget_item_id' => ['nullable', 'integer', $ownItem],
            'bill_action' => ['nullable', Rule::in(['new', 'revise', 'older', 'duplicate'])],
            'related_bill_id' => ['nullable', 'integer', Rule::exists(Bill::class, 'id')->where('wedding_id', CurrentWedding::id())],
            'record_deposit' => 'sometimes|boolean',
            'apply_credit' => 'sometimes|boolean',
            'payment_action' => ['nullable', Rule::in(['payment', 'credit', 'duplicate'])],
        ]);

        $extraction = $document->extraction;
        if ($extraction && in_array($extraction->fields['kind'] ?? null, Document::PLAN_KINDS, true)) {
            return $this->confirmPlan($request, $document, FieldNormaliser::normalise($extraction->fields));
        }
        // The whole edited form, not just the keys with rules above: the normaliser cleans every field.
        $edited = isset($validated['fields']) ? (array) $request->input('fields') : null;
        $fields = FieldNormaliser::normalise($edited ?? $extraction?->fields ?? []);
        $isContract = $fields['kind'] === 'contract';
        $isReceipt = $fields['kind'] === 'receipt' && $fields['payment']['amount'] !== null;

        if (empty($fields['vendor']['name']) && empty($validated['vendor_id'])) {
            return $this->errorResponse('Add the vendor’s name before confirming.', 422);
        }
        if ($isContract && $fields['contract']['value'] === null && ! $fields['contract']['stages']) {
            return $this->errorResponse('Add the contract’s fee or its payment stages before confirming.', 422);
        }
        if (! $isContract && ! $isReceipt && $fields['total'] === null) {
            return $this->errorResponse('Add the total before confirming.', 422);
        }

        // Re-match when the person typed or changed the fields.
        $matches = isset($validated['fields']) || ! $extraction ? $matcher->match($fields) : $extraction->matches;
        if (isset($validated['fields']) || ! $extraction) {
            DocumentExtraction::create([
                'document_id' => $document->id, 'fields' => $fields, 'checks' => $checks->run($fields),
                'matches' => $matches, 'reader' => 'person',
            ]);
        }

        $decisions = [
            'vendor_id' => array_key_exists('vendor_id', $validated) ? $validated['vendor_id'] : ($matches['vendor']['id'] ?? null),
            'budget_item_id' => array_key_exists('budget_item_id', $validated) ? $validated['budget_item_id'] : ($matches['budget_item']['id'] ?? null),
            'bill_action' => $validated['bill_action'] ?? $matches['bill']['action'] ?? 'new',
            'related_bill_id' => $validated['related_bill_id'] ?? $matches['bill']['related_bill_id'] ?? null,
            'record_deposit' => $validated['record_deposit'] ?? true,
            'apply_credit' => $validated['apply_credit'] ?? false,
            'payment_action' => $validated['payment_action'] ?? $matches['payment']['action'] ?? 'credit',
        ];

        $result = match (true) {
            $isContract => $contracts->apply($document, $fields, $decisions, $request->user()),
            $isReceipt => $payments->apply($document, $fields, $decisions, $request->user(), $applier->vendor($fields, $decisions['vendor_id'])),
            default => $applier->apply($document, $fields, $decisions, $request->user()),
        };
        $message = match (true) {
            $document->fresh()->status === 'duplicate' => 'Marked as a duplicate',
            $isReceipt && ($result['credit'] ?? null) !== null => 'Kept as credit with the vendor',
            default => 'Added to your budget',
        };

        return $this->successResponse([
            'document' => $this->present($document->fresh(['extraction', 'bill.lines'])),
        ] + $result, $message);
    }

    public function reject(Document $document): JsonResponse
    {
        if (! $document->isOpen() && $document->status !== 'failed') {
            return $this->errorResponse('This document has already been dealt with.', 422);
        }
        $document->forceFill(['status' => 'rejected'])->save();

        return $this->successResponse($this->present($document->fresh('extraction')), 'Dismissed');
    }

    public function destroy(Document $document): JsonResponse
    {
        if ($document->status === 'confirmed') {
            return $this->errorResponse('This document is part of your budget. Remove the budget line instead.', 422);
        }
        $sharesFile = Document::where('path', $document->path)->whereKeyNot($document->id)->exists();
        if (! $sharesFile) {
            Storage::disk($document->disk)->delete($document->path);
        }
        $document->delete();

        return $this->deletedResponse('Document removed');
    }

    private function present(Document $document): array
    {
        return $document->toArray() + [
            'stages' => Document::STAGES,
            'file_url' => url("/api/documents/{$document->id}/file"),
        ];
    }

    /**
     * A programme, room list or key-persons sheet: people become team roles,
     * rooms become stays and timed items become run-sheet slots. Names not on
     * the guest list are added as guests only if the person chose that.
     */
    private function confirmPlan(Request $request, Document $document, array $fields): JsonResponse
    {
        $add = (bool) ($request->validate(['add_missing_guests' => 'sometimes|boolean'])['add_missing_guests'] ?? false);

        try {
            $result = DB::transaction(fn () => app(PlanApplier::class)->apply($fields, $add));
        } catch (\App\Exceptions\GuestLimitExceededException $e) {
            return $this->errorResponse($e->getMessage(), 422);
        }
        $document->forceFill(['status' => 'confirmed', 'error' => null])->save();

        $parts = array_filter([
            $result['roles'] ? $result['roles'].' on the team' : null,
            $result['stays'] ? $result['stays'].' '.($result['stays'] === 1 ? 'stay' : 'stays') : null,
            $result['slots'] ? $result['slots'].' run-sheet '.($result['slots'] === 1 ? 'slot' : 'slots') : null,
            $result['guests_added'] ? $result['guests_added'].' new '.($result['guests_added'] === 1 ? 'guest' : 'guests') : null,
        ]);

        return $this->successResponse($result + ['document' => $document->fresh()], $parts ? 'Added '.implode(', ', $parts) : 'Nothing new to add');
    }
}
