<?php

namespace App\Services\Documents;

use App\Models\Bill;
use App\Models\Conflict;
use App\Models\Contract;
use App\Services\Plan\RunSheetChecks;

/**
 * Looks across the wedding's contracts and bills for things that don't agree
 * and lists each one for a person to check. It never changes a budget line.
 *
 * - a payment schedule that doesn't add up to the whole fee
 * - an invoice whose payment terms differ from the contract's
 * - an invoice total that differs from the contract's fee
 * - a vendor whose hours run past the venue's time for music to stop
 * - run-sheet clashes (RunSheetChecks): vendors outside their hours, music
 *   past the venue's cut-off, one person in two places
 *
 * Safe to run any time: a clash that still holds keeps its place (and stays
 * dismissed if it was dismissed); one that no longer holds is removed.
 */
class ConflictDetector
{
    public function __construct(private RunSheetChecks $runSheet) {}

    public function run(): void
    {
        $contracts = Contract::with('stages', 'vendor', 'document', 'budgetItem')->get();
        $found = [];

        foreach ($contracts as $contract) {
            $vendor = $contract->vendor?->name ?? 'the vendor';
            $source = $this->source($contract->document_id, $contract->document?->original_name);

            $percent = round($contract->stages->where('refundable', false)->sum('percent'), 2);
            if ($contract->stages->where('refundable', false)->isNotEmpty() && abs($percent - 100) > 0.5) {
                $found["schedule_total:{$contract->id}"] = [
                    'kind' => 'schedule_total',
                    'title' => "{$vendor}’s payment stages add up to ".$this->pct($percent).' of the fee',
                    'message' => 'The stages in the contract are '.$contract->stages->where('refundable', false)->map(fn ($s) => $this->pct($s->percent))->implode(' + ')
                        .', which is '.$this->pct($percent).', not 100%. Ask the vendor which stage is meant to be different.',
                    'sources' => [$source],
                    'budget_item_id' => $contract->budget_item_id,
                ];
            }

            $bill = Bill::where('budget_item_id', $contract->budget_item_id)->where('status', 'current')->with('document')->first();
            if ($bill) {
                $billSource = $this->source($bill->document_id, $bill->document?->original_name);

                if ($contract->value !== null && abs($contract->value - $bill->total) > 1) {
                    $found["value:{$contract->id}:{$bill->id}"] = [
                        'kind' => 'contract_vs_bill_total',
                        'title' => "{$vendor}’s invoice and contract give different totals",
                        'message' => sprintf('The contract says %s %s; the invoice says %s %s. The budget uses the invoice.', $contract->currency, number_format($contract->value), $bill->currency, number_format($bill->total)),
                        'sources' => [$source, $billSource],
                        'budget_item_id' => $contract->budget_item_id,
                    ];
                }

                $billTerms = $this->signature($bill->terms ?? [], 'effective_percent', 'offset_days');
                $contractTerms = $this->signature($contract->stages->where('refundable', false)->toArray(), 'percent', 'due_offset_days');
                if ($billTerms && $contractTerms && $billTerms !== $contractTerms) {
                    $found["terms:{$contract->id}:{$bill->id}"] = [
                        'kind' => 'invoice_vs_contract',
                        'title' => "{$vendor}’s invoice and contract set different payment terms",
                        'message' => 'The contract schedule is '.$this->describe($contractTerms).'; the invoice’s terms say '.$this->describe($billTerms).'. Your reminders follow the contract.',
                        'sources' => [$source, $billSource],
                        'budget_item_id' => $contract->budget_item_id,
                    ];
                }
            }
        }

        // Music past the venue's cut-off, for contracts on the same day.
        foreach ($contracts->whereNotNull('music_off_by') as $venue) {
            foreach ($contracts->whereNotNull('service_end') as $other) {
                if ($other->id === $venue->id || $other->budgetItem?->category !== 'music') {
                    continue;
                }
                if ($venue->event_date && $other->event_date && ! $venue->event_date->equalTo($other->event_date)) {
                    continue;
                }
                if ($this->minutes($other->hhmm('service_end')) > $this->minutes($venue->hhmm('music_off_by'))) {
                    $found["curfew:{$venue->id}:{$other->id}"] = [
                        'kind' => 'music_curfew',
                        'title' => ($other->vendor?->name ?? 'A vendor').' is booked past the venue’s time for music to stop',
                        'message' => sprintf('%s’s contract runs until %s, but %s’s rules say music must be off by %s. Agree the finish time with both before the day.',
                            $other->vendor?->name ?? 'The vendor', $other->hhmm('service_end'), $venue->vendor?->name ?? 'the venue', $venue->hhmm('music_off_by')),
                        'sources' => [$this->source($other->document_id, $other->document?->original_name), $this->source($venue->document_id, $venue->document?->original_name)],
                        'budget_item_id' => $other->budget_item_id,
                    ];
                }
            }
        }

        $found += $this->runSheet->find($contracts);

        Conflict::where('status', 'open')->whereNotIn('key', array_keys($found))->delete();
        Conflict::where('status', 'dismissed')->whereNotIn('key', array_keys($found))->delete();
        foreach ($found as $key => $conflict) {
            $existing = Conflict::where('key', $key)->first();
            $existing ? $existing->update($conflict) : Conflict::create($conflict + ['key' => $key, 'status' => 'open']);
        }
    }

    /** Stages reduced to "share@rule" so two schedules can be compared. */
    private function signature(array $stages, string $percentKey, string $offsetKey): array
    {
        $out = [];
        foreach ($stages as $stage) {
            if (($stage['refundable'] ?? false) || ($stage[$percentKey] ?? null) === null) {
                continue;
            }
            $out[] = ['percent' => round((float) $stage[$percentKey], 1), 'rule' => $stage['due_rule'], 'offset' => $stage[$offsetKey] ?? null];
        }

        return $out;
    }

    private function describe(array $signature): string
    {
        return implode(', then ', array_map(fn ($s) => $this->pct($s['percent']).' '.match ($s['rule']) {
            'on_signing' => 'on booking',
            'before_event' => ($s['offset'] ?? 0).' days before',
            'on_the_day' => 'on the day',
            'after_event' => 'after the event',
            'on_delivery' => 'on delivery',
            default => 'on a set date',
        }, $signature));
    }

    private function pct(float $value): string
    {
        return rtrim(rtrim(number_format($value, 1), '0'), '.').'%';
    }

    /** Minutes into the event day; the small hours count as the night before running on. */
    private function minutes(string $hhmm): int
    {
        [$h, $m] = array_map('intval', explode(':', $hhmm));

        return ($h < 6 ? $h + 24 : $h) * 60 + $m;
    }

    private function source(?int $documentId, ?string $name): array
    {
        return ['document_id' => $documentId, 'name' => $name];
    }
}
