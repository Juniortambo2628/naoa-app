<?php

namespace App\Mail;

use App\Models\Event;
use App\Models\Guest;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class InvitationEmail extends Mailable
{
    use Queueable, SerializesModels;

    public $guest;

    public $rsvpUrl;

    public $subjectText;

    public $messageText;

    public $attachmentPath;

    public $weddingDateFormatted;

    public $rsvpDeadline;

    /** The event invited to, when it isn't the main one. */
    public ?Event $event;

    /**
     * Create a new message instance.
     */
    public function __construct(Guest $guest, $attachmentPath = null, ?Event $event = null)
    {
        $this->guest = $guest;
        $this->attachmentPath = $attachmentPath;
        $this->event = $event && ! $event->is_main ? $event : null;

        if ($this->event) {
            $this->forEvent($this->event);

            return;
        }

        // Point to the formal invitation landing page
        $this->rsvpUrl = \App\Support\WeddingInfo::siteUrl().'/invitation/'.$guest->unique_code;

        $this->subjectText = \App\Models\Setting::getValue('email_invitation_subject', 'You are invited! '.\App\Support\WeddingInfo::coupleNames().'\'s Wedding');
        $this->messageText = \App\Models\Setting::getValue('email_invitation_message', 'We are delighted to invite you to celebrate our wedding day.');

        $weddingDateRaw = \App\Support\WeddingInfo::weddingDate();
        try {
            $date = \Carbon\Carbon::parse($weddingDateRaw);
            $this->weddingDateFormatted = $date->format('F jS, Y');
            // Suggest an RSVP deadline of 1 month prior
            // Since `subMonth` modifies the instance, we create a copy
            $this->rsvpDeadline = \Carbon\Carbon::parse($weddingDateRaw)->subMonth()->format('F jS, Y');
        } catch (\Exception $e) {
            $this->weddingDateFormatted = 'your upcoming wedding date';
            $this->rsvpDeadline = 'one month before the event';
        }
    }

    /** Wording, link and date for an invitation to one of the other events. */
    private function forEvent(Event $event): void
    {
        $couple = \App\Support\WeddingInfo::coupleNames();
        $this->rsvpUrl = \App\Support\WeddingInfo::siteUrl().'/invitation/'.$this->guest->unique_code.'?event='.$event->id;
        $this->subjectText = "You are invited: {$event->name} — {$couple}";
        $this->messageText = $event->description ?: "We would be honoured to have you with us for {$event->name}.";
        $this->weddingDateFormatted = $event->event_date?->format('F jS, Y') ?? 'a date to be confirmed';
        $this->rsvpDeadline = $event->event_date
            ? $event->event_date->copy()->subWeeks(2)->max(now())->format('F jS, Y')
            : 'as soon as you can';
    }

    /**
     * Get the message envelope.
     */
    public function envelope(): Envelope
    {
        return new Envelope(
            subject: $this->subjectText,
        );
    }

    /**
     * Get the message content definition.
     */
    public function content(): Content
    {
        return new Content(
            view: 'emails.invitation',
            with: [
                'subject' => $this->subjectText,
                'messageText' => $this->messageText,
                'rsvpCode' => $this->guest->unique_code,
                'weddingDate' => $this->weddingDateFormatted,
                'rsvpDeadline' => $this->rsvpDeadline,
                'event' => $this->event,
            ]
        );
    }

    /**
     * Get the attachments for the message.
     *
     * @return array<int, \Illuminate\Mail\Mailables\Attachment>
     */
    public function attachments(): array
    {
        if ($this->attachmentPath && file_exists($this->attachmentPath)) {
            $isPdf = strtolower(pathinfo($this->attachmentPath, PATHINFO_EXTENSION)) === 'pdf';

            return [
                \Illuminate\Mail\Mailables\Attachment::fromPath($this->attachmentPath)
                    ->as(($this->event ? \Illuminate\Support\Str::slug($this->event->name, '_') : 'Wedding').'_Invitation.'.($isPdf ? 'pdf' : 'png'))
                    ->withMime($isPdf ? 'application/pdf' : 'image/png'),
            ];
        }

        return [];
    }
}
