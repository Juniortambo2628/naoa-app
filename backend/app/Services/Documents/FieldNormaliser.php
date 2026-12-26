<?php

namespace App\Services\Documents;

use App\Models\BudgetItem;
use Illuminate\Support\Carbon;

/**
 * Brings extracted or hand-edited fields into one predictable shape: numbers
 * as numbers, dates as YYYY-MM-DD or null, known kinds and categories. Values
 * the document didn't state but that follow from it (a missing total from the
 * lines, a missing balance from total − deposit) are filled in and listed in
 * "derived" so the review screen can say so.
 */
class FieldNormaliser
{
    public static function normalise(array $f): array
    {
        $lines = [];
        foreach ($f['lines'] ?? [] as $line) {
            $amount = self::number($line['amount'] ?? null);
            $description = trim((string) ($line['description'] ?? ''));
            if ($description === '' || $amount === null) {
                continue;
            }
            $lines[] = [
                'description' => mb_substr($description, 0, 255),
                'quantity' => self::number($line['quantity'] ?? null),
                'unit_price' => self::number($line['unit_price'] ?? null),
                'amount' => $amount,
            ];
        }

        $derived = [];
        $total = self::number($f['total'] ?? null);
        if ($total === null && $lines) {
            $total = round(array_sum(array_column($lines, 'amount')), 2);
            $derived[] = 'total';
        }
        $deposit = self::number($f['deposit_paid'] ?? null);
        $balance = self::number($f['balance'] ?? null);
        if ($balance === null && $total !== null) {
            $balance = round($total - ($deposit ?? 0), 2);
            $derived[] = 'balance';
        }

        $vendor = (array) ($f['vendor'] ?? []);

        return [
            'kind' => in_array($f['kind'] ?? null, \App\Models\Document::KINDS, true) ? $f['kind'] : 'other',
            'wedding_related' => (bool) ($f['wedding_related'] ?? true),
            'vendor' => [
                'name' => self::text($vendor['name'] ?? null),
                'phone' => self::text($vendor['phone'] ?? null),
                'email' => self::text($vendor['email'] ?? null),
                'kra_pin' => self::text($vendor['kra_pin'] ?? null),
            ],
            'client_name' => self::text($f['client_name'] ?? null),
            'number' => self::text($f['number'] ?? null),
            'issued_on' => self::date($f['issued_on'] ?? null),
            'due_on' => self::date($f['due_on'] ?? null),
            'valid_until' => self::date($f['valid_until'] ?? null),
            'currency' => self::currency($f['currency'] ?? null),
            'lines' => $lines,
            'deposit_paid' => $deposit,
            'total' => $total,
            'balance' => $balance,
            'payment_details' => array_values(array_filter(array_map(fn ($p) => [
                'method' => in_array($p['method'] ?? null, ['mpesa_number', 'mpesa_paybill', 'mpesa_till', 'bank', 'other'], true) ? $p['method'] : 'other',
                'number' => self::text($p['number'] ?? null),
                'account' => self::text($p['account'] ?? null),
            ], (array) ($f['payment_details'] ?? [])), fn ($p) => $p['number'] !== null)),
            'category' => in_array($f['category'] ?? null, BudgetItem::CATEGORIES, true) ? $f['category'] : 'other',
            'notes' => self::text($f['notes'] ?? null),
            'payment_terms' => self::stages((array) ($f['payment_terms'] ?? []), $total),
            'contract' => self::contract((array) ($f['contract'] ?? [])),
            'payment' => self::payment((array) ($f['payment'] ?? [])),
            'plan' => self::plan((array) ($f['plan'] ?? [])),
            'derived' => $derived,
        ];
    }

    /**
     * A programme, room list or key-persons sheet: the event it's for, its
     * slots, its rooms and its people. Rows without the essentials are dropped.
     */
    private static function plan(array $p): array
    {
        $slotKinds = \App\Models\ScheduleItem::KINDS;

        return [
            'event_name' => self::text($p['event_name'] ?? null),
            'event_date' => self::date($p['event_date'] ?? null),
            'property' => self::text($p['property'] ?? null),
            'slots' => array_values(array_filter(array_map(fn ($s) => [
                'start_time' => self::time($s['start_time'] ?? null),
                'end_time' => self::time($s['end_time'] ?? null),
                'title' => self::text($s['title'] ?? null),
                'location' => self::text($s['location'] ?? null),
                'person_name' => self::text($s['person_name'] ?? null),
                'role_label' => self::text($s['role_label'] ?? null),
                'vendor_name' => self::text($s['vendor_name'] ?? null),
                'kind' => in_array($s['kind'] ?? null, $slotKinds, true) ? $s['kind'] : 'programme',
            ], (array) ($p['slots'] ?? [])), fn ($s) => $s['title'] !== null && $s['start_time'] !== null)),
            'rooms' => array_values(array_filter(array_map(fn ($r) => [
                'guest_names' => array_values(array_filter(array_map(fn ($n) => self::text($n), (array) ($r['guest_names'] ?? [])))),
                'property' => self::text($r['property'] ?? null),
                'room' => self::text($r['room'] ?? null),
                'room_type' => self::text($r['room_type'] ?? null),
                'meal_plan' => in_array(strtoupper((string) ($r['meal_plan'] ?? '')), ['RO', 'BB', 'HB', 'FB'], true) ? strtoupper($r['meal_plan']) : null,
                'check_in' => self::date($r['check_in'] ?? null),
                'check_out' => self::date($r['check_out'] ?? null),
                'payer' => in_array($r['payer'] ?? null, ['couple', 'guest', 'family'], true) ? $r['payer'] : null,
            ], (array) ($p['rooms'] ?? [])), fn ($r) => $r['guest_names'] && $r['check_in'] && $r['check_out'] && $r['check_out'] > $r['check_in'])),
            'people' => array_values(array_filter(array_map(fn ($x) => [
                'name' => self::text($x['name'] ?? null),
                'phone' => self::text($x['phone'] ?? null),
                'role_label' => self::text($x['role_label'] ?? null),
                'side' => in_array($x['side'] ?? null, ['bride', 'groom'], true) ? $x['side'] : null,
                'event_name' => self::text($x['event_name'] ?? null),
            ], (array) ($p['people'] ?? [])), fn ($x) => $x['name'] !== null && $x['role_label'] !== null)),
        ];
    }

    /** A contract's value, hours, rules, payment stages and deadlines. */
    private static function contract(array $c): array
    {
        $value = self::number($c['value'] ?? null);

        return [
            'value' => $value,
            'signed' => (bool) ($c['signed'] ?? false),
            'event_date' => self::date($c['event_date'] ?? null),
            'service_start' => self::time($c['service_start'] ?? null),
            'service_end' => self::time($c['service_end'] ?? null),
            'music_off_by' => self::time($c['music_off_by'] ?? null),
            'stages' => self::stages((array) ($c['stages'] ?? []), $value),
            'deadlines' => array_values(array_filter(array_map(fn ($d) => [
                'label' => self::text($d['label'] ?? null),
                'due_rule' => self::rule($d['due_rule'] ?? null),
                'offset_days' => isset($d['offset_days']) && is_numeric($d['offset_days']) ? (int) $d['offset_days'] : null,
                'date' => self::date($d['date'] ?? null),
            ], (array) ($c['deadlines'] ?? [])), fn ($d) => $d['label'] !== null)),
        ];
    }

    /**
     * Payment stages in order. A percentage may be of the whole fee or of what
     * is left after the stages before it ("40% of the balance"); either way
     * effective_percent is its share of the whole fee, so a schedule can be
     * checked against 100%.
     *
     * @return list<array<string, mixed>>
     */
    public static function stages(array $stages, ?float $value): array
    {
        $out = [];
        $remaining = 100.0;
        foreach ($stages as $stage) {
            $label = self::text($stage['label'] ?? null);
            $percent = self::number($stage['percent'] ?? null);
            $amount = self::number($stage['amount'] ?? null);
            if ($label === null || ($percent === null && $amount === null)) {
                continue;
            }
            $refundable = (bool) ($stage['refundable'] ?? false);
            $of = ($stage['percent_of'] ?? null) === 'balance' ? 'balance' : 'total';

            $effective = null;
            if (! $refundable) {
                if ($percent !== null) {
                    $effective = $of === 'balance' ? round($percent * $remaining / 100, 2) : $percent;
                } elseif ($value) {
                    $effective = round($amount / $value * 100, 2);
                }
                $remaining -= $effective ?? 0;
            }

            $out[] = [
                'label' => mb_substr($label, 0, 255),
                'percent' => $percent,
                'percent_of' => $of,
                'amount' => $amount,
                'due_rule' => self::rule($stage['due_rule'] ?? null),
                'offset_days' => isset($stage['offset_days']) && is_numeric($stage['offset_days']) ? (int) $stage['offset_days'] : null,
                'date' => self::date($stage['date'] ?? null),
                'refundable' => $refundable,
                'effective_percent' => $effective,
                'computed_amount' => $amount ?? ($value !== null && $effective !== null ? round($value * $effective / 100, 2) : null),
            ];
        }

        return $out;
    }

    /** A payment shown on a receipt. */
    private static function payment(array $p): array
    {
        return [
            'amount' => self::number($p['amount'] ?? null),
            'paid_on' => self::date($p['paid_on'] ?? null),
            'reference' => self::text($p['reference'] ?? null),
            'method' => in_array($p['method'] ?? null, ['mpesa', 'cash', 'bank', 'card', 'other'], true) ? $p['method'] : 'other',
            'applied_to_number' => self::text($p['applied_to_number'] ?? null),
            'unapplied' => (bool) ($p['unapplied'] ?? false),
        ];
    }

    private static function rule(mixed $value): string
    {
        return in_array($value, DueDates::RULES, true) ? $value : 'fixed_date';
    }

    /** "HH:MM" (24-hour) or null. */
    private static function time(mixed $value): ?string
    {
        return is_string($value) && preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $value) ? $value : null;
    }

    private static function number(mixed $value): ?float
    {
        if (is_int($value) || is_float($value)) {
            return round((float) $value, 2);
        }
        if (is_string($value)) {
            $clean = preg_replace('/[^0-9.\-]/', '', $value);

            return is_numeric($clean) ? round((float) $clean, 2) : null;
        }

        return null;
    }

    private static function text(mixed $value): ?string
    {
        $value = is_string($value) ? trim($value) : null;

        return $value === '' ? null : $value;
    }

    /** Three-letter code; Kenyan shillings written as KSh, Kshs or KES all become KES. */
    private static function currency(mixed $value): string
    {
        $code = strtoupper(preg_replace('/[^A-Za-z]/', '', (string) $value));

        return match (true) {
            $code === '' || str_starts_with($code, 'KSH') => 'KES',
            strlen($code) === 3 => $code,
            default => 'KES',
        };
    }

    private static function date(mixed $value): ?string
    {
        if (! is_string($value) || ! preg_match('/^\d{4}-\d{2}-\d{2}$/', $value)) {
            return null;
        }
        try {
            return Carbon::createFromFormat('!Y-m-d', $value)->toDateString();
        } catch (\Throwable) {
            return null;
        }
    }
}
