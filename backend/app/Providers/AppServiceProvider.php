<?php

namespace App\Providers;

use Anthropic\Client as AnthropicClient;
use App\Models\Wedding;
use App\Services\Documents\ClaudeDocumentReader;
use App\Services\Documents\DocumentReader;
use App\Services\Documents\UnavailableDocumentReader;
use App\Services\Payments\ClaudeMessageTranscriber;
use App\Services\Payments\MessageTranscriber;
use App\Services\Payments\UnavailableMessageTranscriber;
use App\Tenancy\CurrentWedding;
use Illuminate\Queue\Events\JobProcessed;
use Illuminate\Queue\Events\JobProcessing;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // Reading uploaded paperwork: Claude when an API key is configured,
        // otherwise every document goes to manual entry.
        $this->app->bind(DocumentReader::class, function () {
            $key = config('services.anthropic.key');

            return $key
                ? new ClaudeDocumentReader(new AnthropicClient(apiKey: $key), config('services.anthropic.document_model'))
                : new UnavailableDocumentReader;
        });

        // Copying payment messages out of screenshots: Claude when configured;
        // otherwise people paste the text (and PDF slips are still read).
        $this->app->bind(MessageTranscriber::class, function () {
            $key = config('services.anthropic.key');

            return $key
                ? new ClaudeMessageTranscriber(new AnthropicClient(apiKey: $key), config('services.anthropic.document_model'))
                : new UnavailableMessageTranscriber;
        });

        // KRA's PIN checker (GavaConnect): not connected yet, so storefronts
        // get the PIN format check only. Bind a real checker here once Naoa
        // has GavaConnect credentials and its terms are cleared (T2, T7).
        $this->app->bind(\App\Services\Storefronts\KraPinChecker::class, \App\Services\Storefronts\UnavailableKraPinChecker::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        \Illuminate\Support\Facades\Schema::defaultStringLength(191);

        // Passkeys: Naoa issues Sanctum tokens (Bearer), so the package's own
        // session-guard routes are off; App\Http\Controllers\Api\PasskeyController
        // and routes/web.php wire the ceremonies to our API instead.
        \Laravel\Passkeys\Passkeys::ignoreRoutes();

        // Data migrations (and backup verification, which migrates a scratch
        // database) are kept out of version history by the OKJT kit's
        // KitServiceProvider.

        // Queued work (emails, notifications, broadcasts) runs later, in a
        // worker with no request: it carries the wedding it was queued in and
        // runs inside it again, so its queries stay scoped to that wedding.
        Queue::createPayloadUsing(fn () => ['wedding_id' => CurrentWedding::id()]);
        Event::listen(JobProcessing::class, function (JobProcessing $event) {
            $id = $event->job->payload()['wedding_id'] ?? null;
            CurrentWedding::set($id ? Wedding::find($id) : null);
        });
        Event::listen(JobProcessed::class, fn () => CurrentWedding::set(null));

        // Payment Level 1 (gated): a paid M-Pesa prompt becomes a budget payment.
        Event::listen(\Okjt\Kit\Payments\Mpesa\MpesaPaymentSettled::class, \App\Payments\RecordStkPayment::class);
    }
}
