<?php

namespace App\Notifications;

use App\Mail\EnquiryReplied;
use Illuminate\Mail\Mailable;
use Illuminate\Notifications\Notification;
use Okjt\Kit\Content\ContactMessage;

/** The OKJT kit's reply to a contact message (okjt.contact.reply_notification), sent as Naoa's own branded EnquiryReplied. */
class EnquiryReplyNotification extends Notification
{
    public function __construct(public ContactMessage $contact, public string $reply) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): Mailable
    {
        return (new EnquiryReplied($this->contact, $this->reply))->to($notifiable->routeNotificationFor('mail', $this));
    }
}
