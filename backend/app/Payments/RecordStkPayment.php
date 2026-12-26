<?php

namespace App\Payments;

use App\Models\BudgetItem;
use App\Services\Documents\PaymentApplier;
use Okjt\Kit\Payments\Mpesa\MpesaPaymentSettled;

/**
 * When the OKJT kit reports an M-Pesa prompt for a budget line as paid, it
 * becomes an ordinary budget payment (source "api", the M-Pesa receipt as
 * its reference), and the line's schedule and tasks catch up. The kit sends
 * this inside the payment's own wedding; it is recorded once even if a late
 * "paid" follows a timeout the kit inferred.
 */
class RecordStkPayment
{
    public function __construct(private PaymentApplier $payments) {}

    public function handle(MpesaPaymentSettled $event): void
    {
        $mpesa = $event->payment;
        if (! $mpesa->isPaid() || ! $mpesa->payable instanceof BudgetItem || ! empty($mpesa->meta['budget_payment_id'])) {
            return;
        }
        $item = $mpesa->payable;
        $storefront = StorefrontPaybills::storefrontFor($mpesa->payee);
        $payment = $item->payments()->make([
            'amount' => (float) $mpesa->amount,
            'paid_on' => ($mpesa->paid_at ?? now())->timezone('Africa/Nairobi')->toDateString(),
            'method' => 'mpesa',
            'reference' => $mpesa->mpesa_receipt,
            'note' => 'Paid by M-Pesa prompt from Naoa',
        ]);
        $payment->forceFill(['source' => 'api', 'payee' => $storefront?->displayName()])->save();
        $mpesa->forceFill(['meta' => array_merge($mpesa->meta ?? [], ['budget_payment_id' => $payment->id])])->save();

        $this->payments->afterPayment($item, $mpesa->requested_by);
    }
}
