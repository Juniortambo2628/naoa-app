<?php

namespace App\Mail;

use App\Models\Task;
use App\Models\Wedding;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** A to-do's reminder, to the person it's assigned to (or the wedding's owners). */
class TaskReminder extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public Task $task, public Wedding $wedding, public string $link) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Reminder: '.$this->task->title);
    }

    public function content(): Content
    {
        return new Content(view: 'emails.task-reminder');
    }
}
