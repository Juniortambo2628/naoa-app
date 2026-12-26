<?php

namespace App\Services\Payments;

use App\Models\BudgetItem;
use App\Models\BudgetPayment;
use App\Models\Vendor;
use App\Models\VendorCredit;
use App\Services\Documents\ScheduleSync;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Okjt\Kit\Payments\MessageParser;

/**
 * Turns parsed messages into payments a person can review:
 *
 * - pairs a bank's debit alert with the message for the same payment (same
 *   amount, minutes apart, or next to each other when one has no time) so it
 *   counts once and keeps both references;
 * - groups payments to the same payee within a few hours ("paid in 2 parts"),
 *   because banks cap transfers to M-Pesa and big bills arrive in pieces;
 * - flags ones already recorded (same reference) and reversals of recorded ones;
 * - proposes the vendor (phone, paybill or till account, bank account even
 *   when masked, or name) and the budget line, noting when an amount matches
 *   what's owed.
 *
 * Nothing is saved here; MessageController::confirm records the rows a
 * person accepts.
 */
class MessageReconciler
{
    /** Payments to the same payee this close together count as one payment in parts. */
    private const GROUP_MINUTES = 180;

    /** A debit alert and its payment message this close together are the same payment. */
    private const PAIR_MINUTES = 15;

    public function __construct(private MessageParser $parser, private ScheduleSync $schedule) {}

    /** @return array{rows: list<array<string, mixed>>, skipped: list<array<string, mixed>>} */
    public function reconcile(string $text): array
    {
        $messages = $this->parser->parse($text);
        $skipped = [];
        $rows = [];

        foreach ($messages as $i => $msg) {
            if (in_array($msg['kind'], ['unknown', 'info'], true)) {
                $skipped[] = ['index' => $i, 'reason' => $msg['kind'] === 'info' ? ($msg['note'] ?? 'Not a payment') : 'Not a payment message Naoa recognises', 'raw' => $msg['raw']];

                continue;
            }
            $rows[] = $msg + ['index' => $i, 'paired_with' => null];
        }

        $rows = $this->pair($rows);
        $vendors = Vendor::with(['budgetItems.payments', 'budgetItems.contract.stages'])->get();

        foreach ($rows as &$row) {
            $row['payment_id'] = null;
            if ($row['kind'] === 'reversal') {
                $payment = BudgetPayment::where('reference', $row['reverses'])->where('status', '!=', 'reversed')->first();
                $row['action'] = $payment ? 'reverse' : 'skip';
                $row['payment_id'] = $payment?->id;
                $row['message'] = $payment
                    ? "Reverses the payment of {$this->money($payment->amount)} recorded with reference {$row['reverses']}"
                    : "Reverses {$row['reverses']}, which isn’t recorded here";

                continue;
            }

            $refs = array_values(array_filter([$row['mpesa_ref'], $row['bank_ref']]));
            $seen = $refs && (BudgetPayment::whereIn('reference', $refs)->exists()
                || BudgetPayment::whereIn('bank_reference', $refs)->exists()
                || VendorCredit::whereIn('reference', $refs)->exists());

            [$vendor, $how] = $this->vendor($row, $vendors);
            $item = $vendor ? $this->budgetItem($vendor, $row['amount']) : null;

            $row['vendor'] = $vendor ? ['id' => $vendor->id, 'name' => $vendor->name, 'matched_by' => $how] : null;
            $row['budget_item'] = $item ? ['id' => $item->id, 'name' => $item->name, 'balance' => $item->balance] : null;
            $row['action'] = $seen ? 'duplicate' : ($item ? 'record' : 'skip');
            $row['message'] = $seen ? 'Already recorded (same reference)' : ($item ? null : 'Choose a budget line, or skip it');
        }
        unset($row);

        return ['rows' => $this->group($rows), 'skipped' => $skipped];
    }

    /** Merge each bank debit alert into the message for the same payment. */
    private function pair(array $rows): array
    {
        $used = [];
        foreach ($rows as $d => $debit) {
            if ($debit['kind'] !== 'bank_debit') {
                continue;
            }
            foreach ($rows as $p => $payment) {
                if ($p === $d || isset($used[$p]) || in_array($payment['kind'], ['bank_debit', 'reversal'], true) || abs($payment['amount'] - $debit['amount']) > 0.5) {
                    continue;
                }
                $adjacent = abs($p - $d) === 1;
                $close = $this->minutesApart($payment['at'], $debit['at']);
                if (($close !== null && $close <= self::PAIR_MINUTES) || (($close === null || ! $this->hasTime($payment['at'])) && $adjacent)) {
                    $rows[$p]['bank_ref'] = $rows[$p]['bank_ref'] ?? $debit['bank_ref'];
                    $rows[$p]['at'] = $this->hasTime($payment['at']) ? $payment['at'] : ($debit['at'] ?? $payment['at']);
                    $rows[$p]['paired_with'] = $debit['index'];
                    $used[$p] = true;
                    $used[$d] = true;
                    unset($rows[$d]);

                    break;
                }
            }
        }

        return array_values($rows);
    }

    /** Mark payments to the same payee close together as parts of one payment. */
    private function group(array $rows): array
    {
        $key = fn ($r) => $r['account'] ?? $r['till'] ?? $r['phone'] ?? $r['bank_account'] ?? Vendor::matchKey((string) $r['payee']);
        foreach ($rows as $i => $row) {
            $rows[$i]['group'] = null;
        }
        foreach ($rows as $i => $row) {
            if ($row['kind'] === 'reversal' || $rows[$i]['group'] !== null) {
                continue;
            }
            $members = [$i];
            foreach ($rows as $j => $other) {
                if ($j > $i && $other['kind'] !== 'reversal' && $key($other) === $key($row)
                    && ($m = $this->minutesApart($row['at'], $other['at'])) !== null && $m <= self::GROUP_MINUTES) {
                    $members[] = $j;
                }
            }
            if (count($members) > 1) {
                $total = array_sum(array_map(fn ($k) => $rows[$k]['amount'], $members));
                foreach ($members as $n => $k) {
                    $rows[$k]['group'] = ['id' => $i, 'part' => $n + 1, 'of' => count($members), 'total' => $total];
                }
            }
        }

        return $rows;
    }

    /** @return array{0: ?Vendor, 1: ?string} */
    private function vendor(array $row, Collection $vendors): array
    {
        // Receipts show the payee's phone masked ("254722***603"); match it on the known digits.
        $masked = $row['phone'] && str_contains($row['phone'], '*') ? '254'.substr(preg_replace('/[^\d*]/', '', $row['phone']), 3) : null;
        $phone = $masked ? null : Vendor::phoneKey($row['phone']);
        $samePhone = fn (?string $number) => $masked
            ? ($number && ($key = Vendor::phoneKey($number)) && $this->maskMatches($masked, '254'.$key))
            : ($phone && Vendor::phoneKey($number) === $phone);
        foreach ($vendors as $v) {
            $methods = $v->payment_methods ?? [];
            if ($samePhone($v->phone) || collect($methods)->contains(fn ($m) => $samePhone($m['number'] ?? null))) {
                return [$v, 'phone number'];
            }
            foreach ($methods as $m) {
                $number = preg_replace('/\D/', '', (string) ($m['number'] ?? ''));
                $account = preg_replace('/\s/', '', (string) ($m['account'] ?? ''));
                if ($row['till'] && $number === $row['till']) {
                    return [$v, 'till number'];
                }
                if ($row['account'] && $account !== '' && strcasecmp($account, $row['account']) === 0) {
                    return [$v, 'paybill account'];
                }
                if ($row['bank_account'] && ($m['method'] ?? null) === 'bank' && $this->maskMatches($row['bank_account'], $number)) {
                    return [$v, 'bank account'];
                }
            }
        }
        $name = $row['payee'] ? Vendor::matchKey($row['payee']) : '';
        if (strlen($name) >= 4) {
            foreach ($vendors as $v) {
                $key = Vendor::matchKey($v->name);
                if (strlen($key) >= 4 && (str_contains($name, $key) || str_contains($key, $name))) {
                    return [$v, 'name'];
                }
            }
        }

        return [null, null];
    }

    /**
     * Does a masked account ("14XXXXXX0217", "****7877", "XX7199") fit a full
     * one? Known digits at the start and end must match and at least three
     * end digits must be known.
     */
    public function maskMatches(string $masked, string $full): bool
    {
        if ($full === '' || ! preg_match('/^(\d*)[X*]+(\d+)$/i', $masked, $x)) {
            return $masked !== '' && $masked === $full;
        }
        [, $start, $end] = $x;

        return strlen($end) >= 3 && str_starts_with($full, $start) && str_ends_with($full, $end) && strlen($full) >= strlen($start) + strlen($end);
    }

    /** The vendor's budget line still owing money, preferring one whose balance or next stage equals the amount. */
    private function budgetItem(Vendor $vendor, float $amount): ?BudgetItem
    {
        $owing = $vendor->budgetItems->filter(fn (BudgetItem $i) => $i->balance > 0);
        $exact = $owing->first(fn (BudgetItem $i) => abs($i->balance - $amount) < 1
            || collect($this->schedule->describe($i, $i->contract))->contains(fn ($s) => ! $s['paid'] && abs($s['outstanding'] - $amount) < 1));

        return $exact ?? $owing->sortByDesc('id')->first() ?? $vendor->budgetItems->sortByDesc('id')->first();
    }

    private function hasTime(?string $at): bool
    {
        return $at !== null && strlen($at) > 10;
    }

    private function minutesApart(?string $a, ?string $b): ?int
    {
        if ($a === null || $b === null) {
            return null;
        }
        if (! $this->hasTime($a) || ! $this->hasTime($b)) {
            return substr($a, 0, 10) === substr($b, 0, 10) ? 0 : null;
        }

        return (int) abs(Carbon::parse($a)->diffInMinutes(Carbon::parse($b)));
    }

    private function money(float $amount): string
    {
        return 'KES '.number_format($amount);
    }
}
