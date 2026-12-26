<?php

namespace App\Mail;

use App\Models\Guest;
use App\Support\RsvpReminder;
use App\Support\WeddingInfo;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** The one reminder to RSVP a guest asked for (App\Support\RsvpReminder), at the address they gave. */
class RsvpReminderMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public Guest $guest) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Your reminder to RSVP to '.WeddingInfo::coupleNames());
    }

    public function content(): Content
    {
        return new Content(view: 'emails.rsvp-reminder', with: [
            'couple' => WeddingInfo::coupleNames(),
            'weddingDate' => RsvpReminder::weddingDay()->format('j F Y'),
            'replyBy' => RsvpReminder::replyBy()->format('j F Y'),
            'rsvpUrl' => RsvpReminder::link($this->guest),
        ]);
    }
}
