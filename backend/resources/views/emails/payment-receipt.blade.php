<!DOCTYPE html>
<html>
<body style="margin:0;padding:32px 16px;background:#F3EDE7;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#2B221C;">
    <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;padding:32px;">
        <div style="font-size:18px;font-weight:600;">naoa.</div>
        <h1 style="font-size:22px;margin:24px 0 8px;">Thank you — your payment went through</h1>
        <p style="color:#6B5D52;margin:0 0 24px;">{{ $accountName }} is now on the {{ $planName }} plan{{ $expires ? ' until '.$expires : '' }}.</p>
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
            <tr><td style="padding:8px 0;color:#8B7B6B;">Plan</td><td style="padding:8px 0;text-align:right;">{{ $planName }}</td></tr>
            <tr><td style="padding:8px 0;color:#8B7B6B;">Amount</td><td style="padding:8px 0;text-align:right;">{{ $payment->currency }} {{ $amount }}</td></tr>
            <tr><td style="padding:8px 0;color:#8B7B6B;">Paid</td><td style="padding:8px 0;text-align:right;">{{ $payment->paid_at?->format('j F Y, H:i') }}</td></tr>
            <tr><td style="padding:8px 0;color:#8B7B6B;">Method</td><td style="padding:8px 0;text-align:right;">{{ $payment->channel === 'mobile_money' ? 'M-Pesa' : ucfirst((string) $payment->channel) }}</td></tr>
            <tr><td style="padding:8px 0;color:#8B7B6B;">Reference</td><td style="padding:8px 0;text-align:right;">{{ $payment->reference }}</td></tr>
        </table>
        <p style="margin:28px 0 0;"><a href="{{ $billingUrl }}" style="color:#A06A47;font-weight:600;">See your plan and receipts</a></p>
    </div>
</body>
</html>
