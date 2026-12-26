<?php

namespace App\Services\Documents;

use App\Models\Bill;
use App\Models\BudgetItem;
use App\Models\BudgetPayment;
use App\Models\Vendor;
use App\Models\VendorCredit;
use Illuminate\Support\Str;

/**
 * Proposes what a freshly read document belongs to, for a person to confirm:
 * which vendor sent it, which budget line it is for, whether it is a new bill,
 * a newer or older version of one already recorded, or the same bill again,
 * and whether a deposit it shows has already been recorded as a payment.
 *
 * Runs inside the current wedding, so only that wedding's records are seen.
 */
class DocumentMatcher
{
    /** @return array<string, mixed> */
    public function match(array $fields): array
    {
        $vendor = $this->findVendor($fields['vendor'] ?? []);
        if (($fields['kind'] ?? null) === 'contract') {
            return $this->matchContract($fields, $vendor);
        }
        if (($fields['kind'] ?? null) === 'receipt' && ($fields['payment']['amount'] ?? null) !== null) {
            return $this->matchReceipt($fields, $vendor);
        }
        $bill = $vendor ? $this->relatedBill($vendor, $fields) : null;
        $item = $bill?->budgetItem ?? ($vendor ? $vendor->budgetItems()->latest('id')->first() : null);

        $matches = [
            'vendor' => $vendor
                ? ['id' => $vendor->id, 'name' => $vendor->name, 'action' => 'existing']
                : ['id' => null, 'name' => $fields['vendor']['name'] ?? null, 'action' => 'create'],
            'budget_item' => $item
                ? ['id' => $item->id, 'name' => $item->name, 'action' => 'existing']
                : ['id' => null, 'name' => $this->suggestItemName($fields), 'category' => $this->category($fields), 'action' => 'create'],
            'bill' => ['action' => 'new', 'related_bill_id' => null, 'message' => 'A new bill'],
            'deposit' => null,
            'credit' => null,
        ];

        $credit = $vendor ? (float) $vendor->credits()->whereNull('applied_at')->sum('amount') : 0.0;
        if ($credit > 0) {
            $matches['credit'] = ['amount' => $credit, 'message' => sprintf('%s already holds %s you paid earlier', $vendor->name, number_format($credit))];
        }

        if ($bill) {
            $matches['bill'] = $this->billAction($bill, $fields);
        }

        $deposit = (float) ($fields['deposit_paid'] ?? 0);
        if ($deposit > 0) {
            $existing = $item?->payments()->where('amount', $deposit)->first();
            $matches['deposit'] = $existing
                ? ['action' => 'already_recorded', 'payment_id' => $existing->id, 'amount' => $deposit,
                    'message' => 'The deposit of '.number_format($deposit).' is already recorded']
                : ['action' => 'record', 'amount' => $deposit,
                    'message' => 'Record the deposit of '.number_format($deposit).' as paid'];
        }

        return $matches;
    }

    private function vendorMatch(?Vendor $vendor, array $fields): array
    {
        return $vendor
            ? ['id' => $vendor->id, 'name' => $vendor->name, 'action' => 'existing']
            : ['id' => null, 'name' => $fields['vendor']['name'] ?? null, 'action' => 'create'];
    }

    private function matchContract(array $fields, ?Vendor $vendor): array
    {
        $item = $vendor?->budgetItems()->latest('id')->first();
        $replaces = $item?->contract()->exists() ?? false;

        return [
            'vendor' => $this->vendorMatch($vendor, $fields),
            'budget_item' => $item
                ? ['id' => $item->id, 'name' => $item->name, 'action' => 'existing']
                : ['id' => null, 'name' => $this->suggestItemName($fields), 'category' => $this->category($fields), 'action' => 'create'],
            'contract' => $replaces
                ? ['action' => 'replace', 'message' => 'Replaces the contract already recorded for this budget line']
                : ['action' => 'new', 'message' => 'A new contract'],
        ];
    }

    /** A receipt is a payment on a budget line, money held as credit, or one we already have. */
    private function matchReceipt(array $fields, ?Vendor $vendor): array
    {
        $pay = $fields['payment'];
        $item = $vendor?->budgetItems()->latest('id')->first();
        $seen = $pay['reference'] !== null
            && (BudgetPayment::where('reference', $pay['reference'])->exists() || VendorCredit::where('reference', $pay['reference'])->exists());

        $payment = match (true) {
            $seen => ['action' => 'duplicate', 'message' => "A payment with reference {$pay['reference']} is already recorded"],
            $pay['unapplied'] || ! $item => ['action' => 'credit', 'message' => $pay['unapplied']
                ? 'The receipt says this money isn’t against an invoice yet, so it will be kept as credit with the vendor'
                : 'There’s no budget line for this vendor yet, so it will be kept as credit with them'],
            default => ['action' => 'payment', 'message' => 'Record it as a payment on '.$item->name],
        };

        return [
            'vendor' => $this->vendorMatch($vendor, $fields),
            'budget_item' => $item ? ['id' => $item->id, 'name' => $item->name, 'action' => 'existing'] : null,
            'payment' => $payment,
        ];
    }

    private function findVendor(array $vendor): ?Vendor
    {
        $name = trim((string) ($vendor['name'] ?? ''));
        $phone = Vendor::phoneKey($vendor['phone'] ?? null);
        if ($name === '' && $phone === null) {
            return null;
        }
        $key = $name !== '' ? Vendor::matchKey($name) : null;

        return Vendor::query()->get()->first(function (Vendor $v) use ($key, $phone) {
            return ($key && Vendor::matchKey($v->name) === $key)
                || ($phone && Vendor::phoneKey($v->phone) === $phone);
        });
    }

    /** The current bill from this vendor that the document most likely relates to. */
    private function relatedBill(Vendor $vendor, array $fields): ?Bill
    {
        $bills = $vendor->bills()->where('status', 'current')->with('lines')->latest('id')->get();
        if ($bills->isEmpty()) {
            return null;
        }
        $number = $this->normalise($fields['number'] ?? '');
        $lines = $this->lineKeys($fields['lines'] ?? []);

        return $bills->first(fn (Bill $b) => $number !== '' && $this->normalise($b->number ?? '') === $number)
            ?? $bills->sortByDesc(fn (Bill $b) => count(array_intersect($lines, $this->lineKeys($b->lines->toArray()))))
                ->first(fn (Bill $b) => count(array_intersect($lines, $this->lineKeys($b->lines->toArray()))) > 0)
            ?? $bills->first();
    }

    private function billAction(Bill $bill, array $fields): array
    {
        $sameTotal = abs((float) $bill->total - (float) ($fields['total'] ?? 0)) < 1;
        $sameLines = $this->lineKeys($bill->lines->toArray()) == $this->lineKeys($fields['lines'] ?? []);
        $sameDate = ($bill->issued_on?->toDateString()) === ($fields['issued_on'] ?? null);

        if ($sameTotal && $sameLines && $sameDate) {
            return ['action' => 'duplicate', 'related_bill_id' => $bill->id,
                'message' => 'This is the same bill as one already recorded'];
        }

        $newer = $fields['issued_on'] ?? null;
        $older = $newer && $bill->issued_on && $newer < $bill->issued_on->toDateString();

        return $older
            ? ['action' => 'older', 'related_bill_id' => $bill->id,
                'message' => 'An earlier version of a bill already recorded; it will be kept in its history only']
            : ['action' => 'revise', 'related_bill_id' => $bill->id,
                'message' => sprintf('Replaces the bill for %s with this newer version', number_format((float) $bill->total))];
    }

    /** @return list<string> */
    private function lineKeys(array $lines): array
    {
        $keys = array_map(fn ($l) => $this->normalise($l['description'] ?? ''), $lines);
        sort($keys);

        return array_values(array_filter($keys));
    }

    private function normalise(string $text): string
    {
        return (string) Str::of($text)->lower()->ascii()->replaceMatches('/[^a-z0-9]+/', ' ')->trim();
    }

    private function category(array $fields): string
    {
        $hint = $fields['category'] ?? null;

        return in_array($hint, BudgetItem::CATEGORIES, true) ? $hint : 'other';
    }

    private function suggestItemName(array $fields): string
    {
        $vendor = trim((string) ($fields['vendor']['name'] ?? ''));
        $label = BudgetItem::LABELS[$this->category($fields)] ?? 'Other costs';

        return $vendor !== '' ? "{$label} – {$vendor}" : $label;
    }
}
