<?php

namespace App\Mail;

use App\Models\Guest;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** Confirms a guest's answers for events other than the wedding day. */
class EventRsvpConfirmation extends Mailable
{
    use Queueable, SerializesModels;

    /**
     * @param  array<int, array{event: \App\Models\Event, attending: bool}>  $answers
     */
    public function __construct(public Guest $guest, public array $answers) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Your reply — '.\App\Support\WeddingInfo::coupleNames());
    }

    public function content(): Content
    {
        return new Content(view: 'emails.event-rsvp-confirmation', with: ['subject' => 'Your reply']);
    }
}
