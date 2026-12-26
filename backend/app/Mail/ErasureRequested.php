<?php

namespace App\Mail;

use App\Models\Wedding;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;
use Okjt\Kit\Privacy\ErasureRequest;

/** Tells a wedding's owners that someone asked for their data to be deleted, and by when. */
class ErasureRequested extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public Wedding $wedding, public ErasureRequest $erasure) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: "{$this->erasure->name} asked for their details to be deleted");
    }

    public function content(): Content
    {
        return new Content(view: 'emails.erasure-requested', with: [
            'privacyUrl' => $this->wedding->url().'/admin/dashboard/privacy',
            'due' => $this->erasure->due_at->format('j F Y'),
        ]);
    }
}
