<?php

namespace App\Mail;

use App\Models\PhotoRemovalRequest;
use App\Models\Wedding;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** Tells a wedding's owners someone asked for a gallery photo to be taken down (it is already hidden). */
class PhotoRemovalRequested extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public Wedding $wedding, public PhotoRemovalRequest $removal) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: "{$this->removal->name} asked for a photo to be taken down");
    }

    public function content(): Content
    {
        return new Content(view: 'emails.photo-removal-requested', with: [
            'galleryUrl' => $this->wedding->url().'/admin/dashboard/gallery?view=takedown',
            'due' => $this->removal->due_at->format('j F Y'),
            'whose' => $this->removal->relation === 'my_child' ? 'their child' : 'them',
        ]);
    }
}
