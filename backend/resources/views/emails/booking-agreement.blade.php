<!DOCTYPE html>
<html>
<body style="margin:0;padding:32px 16px;background:#F3EDE7;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#2B221C;">
    <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;padding:32px;">
        <div style="font-size:18px;font-weight:600;">naoa.</div>
        @if ($forVendor)
            <h1 style="font-size:22px;margin:24px 0 8px;">{{ $s['client']['name'] }} accepted your terms</h1>
            <p style="color:#6B5D52;margin:0 0 24px;">They booked {{ $s['service']['name'] ?? 'you' }}{{ $s['space'] ? ' ('.$s['space']['name'].')' : '' }} for {{ $s['client']['wedding'] }}. Confirm or decline the booking from your storefront on Naoa.</p>
        @else
            <h1 style="font-size:22px;margin:24px 0 8px;">You booked {{ $s['storefront']['name'] }}</h1>
            <p style="color:#6B5D52;margin:0 0 24px;">Here is your copy of the agreement, with the terms you accepted. Keep it: it's your written record of what was agreed.</p>
        @endif
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
            <tr><td style="padding:8px 0;color:#8B7B6B;">Price</td><td style="padding:8px 0;text-align:right;">KES {{ number_format($s['booking']['price'], 2) }}</td></tr>
            @if ($s['booking']['event_date'])
            <tr><td style="padding:8px 0;color:#8B7B6B;">Event</td><td style="padding:8px 0;text-align:right;">{{ $s['booking']['event'] ? $s['booking']['event'].', ' : '' }}{{ \Illuminate\Support\Carbon::parse($s['booking']['event_date'])->format('j F Y') }}</td></tr>
            @endif
            <tr><td style="padding:8px 0;color:#8B7B6B;">Delivery</td><td style="padding:8px 0;text-align:right;">{{ \Illuminate\Support\Carbon::parse($s['booking']['delivery_date'])->format('j F Y') }}</td></tr>
            <tr><td style="padding:8px 0;color:#8B7B6B;">Terms</td><td style="padding:8px 0;text-align:right;">Version {{ $s['terms']['version'] }}</td></tr>
        </table>
        <p style="color:#8B7B6B;font-size:12px;margin:28px 0 0;">Naoa records bookings and is not a party to them. The agreement is between {{ $s['client']['name'] }} and {{ $s['storefront']['legal_name'] ?: $s['storefront']['name'] }}.</p>
    </div>
</body>
</html>
