@php
    $money = fn ($v) => 'KES '.number_format((float) $v, 2);
    $date = fn ($v) => $v ? \Illuminate\Support\Carbon::parse($v)->format('j F Y') : '—';
    $rule = [
        'on_signing' => 'on booking', 'on_the_day' => 'on the event day', 'on_delivery' => 'on delivery',
    ];
    $due = function ($st) use ($rule) {
        return match ($st['due_rule']) {
            'before_event' => ($st['offset_days'] ?? 0).' days before the event',
            'after_event' => ($st['offset_days'] ?? 0).' days after the event',
            default => $rule[$st['due_rule']] ?? $st['due_rule'],
        };
    };
    $t = $s['terms'];
    $rules = $t['house_rules'] ?? [];
@endphp
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
    body { font-family: DejaVu Sans, sans-serif; font-size: 11px; color: #2B221C; line-height: 1.45; }
    h1 { font-size: 18px; margin: 0 0 4px; }
    h2 { font-size: 13px; margin: 18px 0 6px; border-bottom: 1px solid #E5DCD3; padding-bottom: 3px; }
    table { width: 100%; border-collapse: collapse; }
    td, th { padding: 4px 6px; vertical-align: top; text-align: left; }
    th { color: #6B5D52; font-weight: normal; width: 38%; }
    .muted { color: #6B5D52; }
    .box { border: 1px solid #E5DCD3; padding: 8px 10px; margin-top: 6px; }
    ul { margin: 2px 0 2px 16px; padding: 0; }
</style>
</head>
<body>
    <h1>Booking agreement</h1>
    <div class="muted">Booking {{ $s['booking']['id'] }} · Terms version {{ $t['version'] }} · Accepted {{ \Illuminate\Support\Carbon::parse($s['accepted_at'])->format('j F Y, H:i') }}</div>

    <h2>The parties</h2>
    <table>
        <tr><th>Vendor</th><td>{{ $s['storefront']['legal_name'] ?: $s['storefront']['name'] }}@if ($s['storefront']['legal_name'] && $s['storefront']['legal_name'] !== $s['storefront']['name']) (trading as {{ $s['storefront']['name'] }})@endif</td></tr>
        <tr><th>KRA PIN / registration</th><td>{{ $s['storefront']['kra_pin'] ?: '—' }}{{ $s['storefront']['brs_number'] ? ' · '.$s['storefront']['brs_number'] : '' }}</td></tr>
        <tr><th>Vendor contact</th><td>{{ implode(' · ', array_filter([$s['storefront']['phone'], $s['storefront']['email'], $s['storefront']['location']])) }}</td></tr>
        <tr><th>Client</th><td>{{ $s['client']['name'] }} ({{ $s['client']['email'] }}), for {{ $s['client']['wedding'] }}</td></tr>
    </table>

    <h2>What is booked</h2>
    <table>
        @if ($s['service'])
        <tr><th>Service</th><td>{{ $s['service']['name'] }} ({{ $s['service']['category_label'] }}){{ $s['package'] ? ', package: '.$s['package']['name'] : '' }}</td></tr>
        <tr><th>Included</th><td><ul>@foreach (($s['package']['inclusions'] ?? null) ?: ($s['service']['inclusions'] ?? []) as $inc)<li>{{ $inc }}</li>@endforeach</ul></td></tr>
        @endif
        @if ($s['space'])
        <tr><th>Space</th><td>{{ $s['space']['name'] }} ({{ $s['space']['setting'] }}), fee {{ $money($s['space']['fee']) }}@foreach ($s['space']['mandatory_extras'] ?? [] as $x), plus {{ $x['label'] }} {{ $money($x['price']) }} (compulsory)@endforeach</td></tr>
        @endif
        <tr><th>Event</th><td>{{ $s['booking']['event'] ? $s['booking']['event'].', ' : '' }}{{ $date($s['booking']['event_date']) }}@if ($s['booking']['start_time']), {{ substr($s['booking']['start_time'], 0, 5) }}–{{ substr((string) $s['booking']['end_time'], 0, 5) }}@endif</td></tr>
        @if ($s['booking']['guests'])<tr><th>Guests</th><td>{{ $s['booking']['guests'] }}</td></tr>@endif
        <tr><th>Delivery date</th><td>{{ $date($s['booking']['delivery_date']) }} ({{ $t['delivery_time'] }})</td></tr>
        <tr><th>Total price</th><td><strong>{{ $money($s['booking']['price']) }}</strong>{{ ($s['service']['price_includes_tax'] ?? true) ? ' including taxes' : ' plus taxes' }}</td></tr>
        @if (! empty($s['service']['extras']))
        <tr><th>Extras, if asked for</th><td>@foreach ($s['service']['extras'] as $x){{ $x['label'] }}: {{ $money($x['price']) }}{{ ['per_hour' => ' per hour', 'per_guest' => ' per guest', 'per_day' => ' per day'][$x['unit']] ?? '' }}@if (! $loop->last); @endif @endforeach</td></tr>
        @endif
    </table>

    <h2>Payment schedule</h2>
    <table>
        @foreach ($t['payment_stages'] ?? [] as $st)
        <tr><th>{{ $st['label'] }}</th><td>{{ ($st['refundable'] ?? false) ? $money($t['refundable_deposit']).' refundable deposit' : rtrim(rtrim(number_format($st['percent'], 1), '0'), '.').'% ('.$money($s['booking']['price'] * $st['percent'] / 100).')' }}, due {{ $due($st) }}</td></tr>
        @endforeach
    </table>
    <div class="box"><strong>Refundable and non-refundable amounts.</strong> {{ $t['refund_note'] }}</div>
    <p class="muted">Pay only to the vendor's own payment details: @foreach ($s['storefront']['payment_methods'] as $m){{ ['mpesa_paybill' => 'Paybill', 'mpesa_till' => 'Till', 'mpesa_number' => 'M-Pesa', 'bank' => 'Bank'][$m['method']] ?? $m['method'] }} {{ $m['number'] }}{{ ! empty($m['account']) ? ' account '.$m['account'] : '' }}{{ ! empty($m['bank']) ? ' ('.$m['bank'].')' : '' }}@if (! $loop->last); @endif @endforeach. Naoa never receives or holds payments.</p>

    <h2>Cancellation and postponement</h2>
    <table>
        <tr><th>If the client cancels</th><td><ul>@foreach ($t['cancellation_by_client'] ?? [] as $tier)<li>{{ $tier['days_before'] }} or more days before the event: {{ rtrim(rtrim(number_format($tier['refund_percent'], 1), '0'), '.') }}% of the amount paid is refunded</li>@endforeach<li>Later than that: no refund, except refundable deposits</li></ul></td></tr>
        <tr><th>If the vendor cancels</th><td>{{ $t['cancellation_by_vendor'] }}</td></tr>
        <tr><th>Postponement</th><td>{{ $t['postponement'] }}</td></tr>
        <tr><th>Late delivery</th><td>{{ $t['late_delivery'] }}</td></tr>
        <tr><th>Guest numbers</th><td>{{ implode('; ', array_filter([
            ! empty($t['guest_count']['minimum']) ? 'minimum '.$t['guest_count']['minimum'].' guests' : null,
            ! empty($t['guest_count']['tolerance_percent']) ? 'final numbers may vary by '.$t['guest_count']['tolerance_percent'].'%' : null,
            $t['guest_count']['note'] ?? null])) }}</td></tr>
        <tr><th>Overtime</th><td>{{ implode('; ', array_filter([! empty($t['overtime']['rate_per_hour']) ? $money($t['overtime']['rate_per_hour']).' per hour' : null, $t['overtime']['note'] ?? null])) }}</td></tr>
    </table>

    @if ($rules)
    <h2>Venue rules</h2>
    <ul>
        @if (! empty($rules['hire_from']))<li>The venue can be used from {{ $rules['hire_from'] }} to {{ $rules['hire_until'] }}.</li>@endif
        @if (! empty($rules['music_off_by']))<li>Music must stop by {{ $rules['music_off_by'] }}.</li>@endif
        @if (($rules['setup_from'] ?? null) === 'day_before')<li>Set-up can start the day before the event, not earlier.</li>@elseif (($rules['setup_from'] ?? null) === 'same_day')<li>Set-up only on the event day.</li>@endif
        @if (! empty($rules['breakdown_by']))<li>Breakdown must be finished by {{ $rules['breakdown_by'] }}{{ ! empty($rules['breakdown_next_day']) ? ' the next day' : '' }}{{ ! empty($rules['breakdown_penalty']) ? '; late breakdown costs '.$money($rules['breakdown_penalty']) : '' }}.</li>@endif
        @if (! empty($rules['caterer_insurance']))<li>Outside caterers must show insurance.</li>@endif
        @if (! empty($rules['no_plastic_walkways']))<li>No plastic walkways.</li>@endif
        @foreach ($rules['other'] ?? [] as $other)<li>{{ $other }}</li>@endforeach
    </ul>
    @endif

    <h2>Complaints</h2>
    <p>{{ $s['storefront']['complaints_channel'] }}</p>

    <p class="muted" style="margin-top:18px;">The client accepted these terms on Naoa on {{ \Illuminate\Support\Carbon::parse($s['accepted_at'])->format('j F Y \a\t H:i') }}. Naoa provides the listing and keeps this record; it is not a party to this agreement and does not handle payments. Both sides received this copy by email when the terms were accepted.</p>
</body>
</html>
