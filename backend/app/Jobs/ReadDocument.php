<?php

namespace App\Jobs;

use App\Models\Document;
use App\Models\DocumentExtraction;
use App\Models\Wedding;
use App\Services\Documents\DocumentMatcher;
use App\Services\Documents\DocumentReader;
use App\Services\Documents\DocumentReadException;
use App\Services\Documents\ExtractionChecks;
use App\Services\Plan\PlanApplier;
use App\Tenancy\CurrentWedding;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;

/**
 * Reads an uploaded document in the background, moving through the real
 * stages the dashboard shows: reading → checking the sums → matching to the
 * budget → ready for review. It never changes the budget; a person confirms
 * first (DocumentController::confirm).
 */
class ReadDocument implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable;

    public int $tries = 1;

    public int $timeout = 300;

    public function __construct(public int $documentId, public int $weddingId) {}

    public function handle(DocumentReader $reader, ExtractionChecks $checks, DocumentMatcher $matcher): void
    {
        $wedding = Wedding::find($this->weddingId);
        if (! $wedding) {
            return;
        }

        CurrentWedding::run($wedding, function () use ($reader, $checks, $matcher) {
            $document = Document::find($this->documentId);
            if (! $document || ! in_array($document->status, ['queued', 'failed'], true)) {
                return;
            }

            try {
                $document->forceFill(['error' => null])->save();
                $document->enterStage('reading', 'reading');
                $fields = $reader->read($document->mime, Storage::disk($document->disk)->get($document->path));

                // Programmes, room lists and key-persons sheets have no sums; they're matched to guests and events.
                $isPlan = in_array($fields['kind'], Document::PLAN_KINDS, true);
                $document->enterStage('checking');
                $results = $isPlan ? [] : $checks->run($fields);

                $document->enterStage('matching');
                $matches = $isPlan ? app(PlanApplier::class)->preview($fields) : $matcher->match($fields);

                DocumentExtraction::create([
                    'document_id' => $document->id, 'fields' => $fields, 'checks' => $results,
                    'matches' => $matches, 'reader' => $reader->name(),
                ]);
                $document->forceFill(['kind' => $fields['kind']])->save();
                $document->enterStage('ready', 'needs_review');
            } catch (DocumentReadException $e) {
                $document->forceFill(['status' => 'failed', 'error' => $e->getMessage()])->save();
            } catch (\Throwable $e) {
                Log::error('Reading document failed', ['document' => $document->id, 'error' => $e->getMessage()]);
                $document->forceFill(['status' => 'failed', 'error' => 'Something went wrong reading this document. Try again, or enter the details by hand.'])->save();
            }
        });
    }
}
