<?php

namespace App\Mail;

use App\Models\Wedding;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** Sent to a wedding's owners before its guests' personal data is cleared (plan §4.11). */
class RetentionNotice extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public Wedding $wedding, public string $deletedOn) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: "Guest details for {$this->wedding->name} will be cleared on {$this->deletedOn}");
    }

    public function content(): Content
    {
        return new Content(view: 'emails.retention-notice', with: [
            'privacyUrl' => $this->wedding->url().'/admin/dashboard/privacy',
        ]);
    }
}
