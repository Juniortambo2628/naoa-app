<?php

namespace App\Notifications;

use App\Mail\EnquiryReceived;
use Illuminate\Mail\Mailable;
use Illuminate\Notifications\Notification;
use Okjt\Kit\Content\ContactMessage;

/**
 * The OKJT kit's "new contact message" email (okjt.contact.received_notification),
 * sent as Naoa's own branded EnquiryReceived. Kit candidate: let the kit's
 * notification return a Mailable, so a project can subclass it.
 */
class EnquiryReceivedNotification extends Notification
{
    public function __construct(public ContactMessage $contact) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): Mailable
    {
        return (new EnquiryReceived($this->contact))
            ->to($notifiable->routeNotificationFor('mail', $this))
            ->replyTo($this->contact->email, $this->contact->name);
    }
}
