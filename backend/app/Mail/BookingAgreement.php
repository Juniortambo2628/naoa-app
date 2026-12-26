<?php

namespace App\Mail;

use App\Models\Booking;
use App\Models\TermsAcceptance;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * The written agreement for a booking, sent to both sides the moment the
 * client accepts the terms, with the PDF attached.
 */
class BookingAgreement extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public Booking $booking, public TermsAcceptance $acceptance, public string $pdf, public bool $forVendor) {}

    public function envelope(): Envelope
    {
        $s = $this->acceptance->terms_snapshot;

        return new Envelope(subject: $this->forVendor
            ? "New booking on Naoa: {$s['client']['wedding']}"
            : "Your booking with {$s['storefront']['name']}: the agreement");
    }

    public function content(): Content
    {
        return new Content(view: 'emails.booking-agreement', with: [
            's' => $this->acceptance->terms_snapshot,
            'forVendor' => $this->forVendor,
        ]);
    }

    public function attachments(): array
    {
        return [Attachment::fromData(fn () => $this->pdf, "booking-{$this->booking->id}-agreement.pdf")->withMime('application/pdf')];
    }
}
