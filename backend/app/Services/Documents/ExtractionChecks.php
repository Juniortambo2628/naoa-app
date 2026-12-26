<?php

namespace App\Services\Documents;

/**
 * The sums on a bill, checked: every line (quantity × price = amount), the
 * lines against the stated total, and total − deposit against the stated
 * balance. Only failures need a person's attention; passes are listed too so
 * the review screen can say what was checked.
 */
class ExtractionChecks
{
    /** Shillings of rounding allowed before a sum counts as wrong. */
    private const TOLERANCE = 1.0;

    /** @return list<array{check: string, ok: bool, message: string}> */
    public function run(array $fields): array
    {
        $checks = [];
        $lines = $fields['lines'] ?? [];

        foreach ($lines as $i => $line) {
            $qty = $line['quantity'] ?? null;
            $price = $line['unit_price'] ?? null;
            if ($qty === null || $price === null) {
                continue;
            }
            $expected = round($qty * $price, 2);
            $ok = abs($expected - (float) $line['amount']) <= self::TOLERANCE;
            $checks[] = [
                'check' => 'line',
                'line' => $i,
                'ok' => $ok,
                'message' => $ok
                    ? sprintf('%s: %s × %s = %s', $line['description'], $this->n($qty), $this->n($price), $this->n($line['amount']))
                    : sprintf('%s: %s × %s is %s, but the line says %s', $line['description'], $this->n($qty), $this->n($price), $this->n($expected), $this->n($line['amount'])),
            ];
        }

        $total = $fields['total'] ?? null;
        if ($lines && $total !== null) {
            $sum = round(array_sum(array_map(fn ($l) => (float) $l['amount'], $lines)), 2);
            $ok = abs($sum - (float) $total) <= self::TOLERANCE;
            $checks[] = [
                'check' => 'total',
                'ok' => $ok,
                'message' => $ok
                    ? 'The lines add up to the total of '.$this->n($total)
                    : sprintf('The lines add up to %s, but the total says %s', $this->n($sum), $this->n($total)),
            ];
        }

        $deposit = (float) ($fields['deposit_paid'] ?? 0);
        $balance = $fields['balance'] ?? null;
        if ($total !== null && $balance !== null) {
            $expected = round((float) $total - $deposit, 2);
            $ok = abs($expected - (float) $balance) <= self::TOLERANCE;
            $checks[] = [
                'check' => 'balance',
                'ok' => $ok,
                'message' => $ok
                    ? sprintf('Total %s less %s paid leaves %s', $this->n($total), $this->n($deposit), $this->n($balance))
                    : sprintf('Total %s less %s paid is %s, but the balance says %s', $this->n($total), $this->n($deposit), $this->n($expected), $this->n($balance)),
            ];
        }

        $stages = array_filter($fields['contract']['stages'] ?? [], fn ($s) => ! $s['refundable'] && $s['effective_percent'] !== null);
        if ($stages) {
            $sum = round(array_sum(array_column($stages, 'effective_percent')), 2);
            $ok = abs($sum - 100) <= 0.5;
            $parts = implode(' + ', array_map(fn ($s) => $this->n($s['effective_percent']).'%', $stages));
            $checks[] = [
                'check' => 'schedule',
                'ok' => $ok,
                'message' => $ok
                    ? "The payment stages ({$parts}) cover the whole fee"
                    : "The payment stages ({$parts}) add up to {$this->n($sum)}% of the fee, not 100%",
            ];
        }

        return $checks;
    }

    private function n(float|int|string|null $value): string
    {
        $value = (float) $value;

        return number_format($value, fmod($value, 1.0) === 0.0 ? 0 : 2);
    }
}
