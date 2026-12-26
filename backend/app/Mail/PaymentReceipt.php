<?php

namespace App\Mail;

use App\Billing\Plans;
use App\Models\Payment;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** Sent once a plan payment succeeds: the account's receipt. */
class PaymentReceipt extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public Payment $payment) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Your Naoa receipt ('.$this->payment->reference.')');
    }

    public function content(): Content
    {
        $account = $this->payment->account;

        return new Content(view: 'emails.payment-receipt', with: [
            'planName' => Plans::get($this->payment->plan)['name'] ?? $this->payment->plan,
            'amount' => number_format($this->payment->amount / 100, 2),
            'accountName' => $account?->name,
            'expires' => $account?->plan_expires_at?->format('j F Y'),
            'billingUrl' => rtrim(config('app.frontend_url') ?: config('app.url'), '/').'/billing',
        ]);
    }
}
