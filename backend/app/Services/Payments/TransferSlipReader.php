<?php

namespace App\Services\Payments;

use Illuminate\Support\Carbon;

/**
 * Reads the text layer of a transfer slip PDF without AI and turns it into
 * one "Transfer slip" line that MessageParser reads, so slips go through the
 * same review as pasted messages and a person can see (and correct) what was
 * read:
 *
 *   Transfer slip (SWIFT) ref FTC260618ZBAV: KES 210,965.00 to EXAMPLE TILE
 *   CENTRE LTD, account 0700000133, bank ABSA, on 18/06/2026 at 09:20. For: …
 *
 * Formats from the research samples: a bank's SWIFT (MT103 / pacs.008)
 * confirmation, NCBA Connect's "Domestic Funds Transfer" e-receipt (PesaLink,
 * RTGS, EFT), and Safaricom's emailed M-Pesa receipt.
 */
class TransferSlipReader
{
    /** Kenyan bank codes in SWIFT BICs (first four letters). */
    private const BANKS = [
        'BARC' => 'ABSA', 'KCBL' => 'KCB', 'EQBL' => 'EQUITY', 'CBAF' => 'NCBA', 'SCBL' => 'STANDARD CHARTERED',
        'KCOO' => 'CO-OP', 'IMBL' => 'I&M', 'SBIC' => 'STANBIC', 'DTKE' => 'DTB', 'CITI' => 'CITIBANK',
        'FABL' => 'FAMILY', 'NBKE' => 'NATIONAL BANK', 'GTBI' => 'GUARANTY TRUST', 'ECOC' => 'ECOBANK',
        'SIDN' => 'SIDIAN', 'HFCK' => 'HFC', 'PRIE' => 'PRIME', 'BKID' => 'BANK OF INDIA', 'CRMI' => 'CREDIT BANK',
    ];

    /** @return string|null the slip as one line, or null when the text isn't a slip this reads */
    public function fromText(string $text): ?string
    {
        $text = str_replace(["\r\n", "\r", "\t"], ["\n", "\n", ' '], $text);

        return $this->swift($text) ?? $this->domesticTransfer($text) ?? $this->mpesaReceipt($text);
    }

    /** A bank's SWIFT confirmation: fields 20 (reference), 32A (date, amount), 57A (bank), 59 (beneficiary), 70 (purpose). */
    private function swift(string $text): ?string
    {
        if (! preg_match('/\b32A:/', $text) || ! preg_match('/\b59[AF]?:/', $text)) {
            return null;
        }
        $field = fn (string $tag) => preg_match('/\b'.$tag.':[^\n]*\n(.*?)(?=\n\s*\d{2}[A-Z]?:|\n\S|\z)/s', $text, $x)
            ? array_values(array_filter(array_map('trim', explode("\n", $x[1])), 'strlen')) : [];

        $amount = preg_match('/32A:.*?Amount\s*:\s*#?([\d,.]+)#?/s', $text, $a) ? $a[1] : null;
        $currency = preg_match('/32A:.*?Currency\s*:\s*([A-Z]{3})/s', $text, $c) ? $c[1] : 'KES';
        $date = preg_match('/32A:.*?Date\s*:\s*(\d{1,2} \w{3} \d{4})/s', $text, $d) ? $this->date($d[1]) : null;
        $ref = $field('20')[0] ?? null;
        $beneficiary = $field('59[AF]?');
        $account = isset($beneficiary[0]) && str_starts_with($beneficiary[0], '/') ? ltrim(array_shift($beneficiary), '/') : null;
        $payee = $beneficiary[0] ?? null;
        $bic = $field('57A')[0] ?? null;
        $purpose = implode(' ', $field('70'));
        if (! $amount || ! $payee || ! $date) {
            return null;
        }

        // The page footer has the time the bank sent it: "CBAFKENXXXX - 18/Jun/2026 9:20:50 AM".
        $time = preg_match('/(\d{1,2})\/(\w{3})\/(\d{4})\s+(\d{1,2}:\d{2})(?::\d{2})?\s*([AP]M)/', $text, $t)
            && $this->date("{$t[1]} {$t[2]} {$t[3]}") === $date ? Carbon::parse("{$t[4]} {$t[5]}")->format('H:i') : null;

        return $this->line('SWIFT', $ref, $currency, $amount, $payee, [
            'account' => $account, 'bank' => $bic ? (self::BANKS[substr($bic, 0, 4)] ?? $bic) : null,
        ], $date, $time, $purpose);
    }

    /** NCBA Connect "Domestic Funds Transfer" e-receipt (PesaLink, RTGS or EFT). */
    private function domesticTransfer(string $text): ?string
    {
        if (! preg_match('/Funds Transfer/i', $text) || ! preg_match('/Transfer Amount\s+([\d,.]+)/i', $text, $amount)) {
            return null;
        }
        $get = fn (string $label, string $until) => preg_match('/'.$label.'\s+(.+?)\s*(?='.$until.')/is', $text, $x)
            ? trim(preg_replace('/\s+/', ' ', $x[1])) : null;

        $mode = strtoupper($get('Mode of Payment', 'Transfer Amount|\n') ?? '');
        $payee = $get('Beneficiary Name', 'Beneficiary Account|\n');
        $date = ($d = $get('Value Date', 'Narrative|\n')) ? $this->date($d) : null;
        if (! $payee || ! $date) {
            return null;
        }

        return $this->line($mode === 'PESALINK' ? 'PesaLink' : ($mode ?: 'Bank transfer'),
            $get('Host Reference Number', '\s|$') ?? $get('Reference\s+Number', '\s'),
            'KES', $amount[1], $payee, [
                'account' => $get('Beneficiary Account No\.?', '\n|$'),
                'bank' => $get('Beneficiary Bank Name', 'Beneficiary Bank Code|Beneficiary Name'),
            ], $date, null, $get('Narrative', '\n|$'));
    }

    /** Safaricom's emailed M-Pesa receipt: "Sent To", "Transaction No", the payee's masked phone. */
    private function mpesaReceipt(string $text): ?string
    {
        if (! preg_match('/Transaction No:?\s*([A-Z0-9]{10})/', $text, $ref) || ! preg_match('/Total Amount Paid:?\s*KES\s*([\d,.]+)/i', $text, $amount)) {
            return null;
        }
        $payee = preg_match('/Sent To:?\s*(.+?)\s*(?=Transaction No|Payment Type|$)/s', $text, $p) ? trim(preg_replace('/\s+/', ' ', $p[1])) : null;
        if (! $payee || ! preg_match('/Date:?\s*(\d{1,2})(?:st|nd|rd|th)?\s+(\w{3})\w*\s+(\d{4})\s+(\d{1,2}:\d{2})\s*([AP]M)?/i', $text, $d)) {
            return null;
        }
        // The first phone number is the sender's; the masked one after "Payment Type" is the payee's.
        $phone = preg_match('/Payment Type.*?Phone Number:?\s*([\d*]{9,})/s', $text, $ph) ? $ph[1] : null;
        $till = preg_match('/Till Number:?\s*(\d{5,7})/i', $text, $tl) ? $tl[1] : null;
        $account = preg_match('/Account(?: Number| No\.?)?:?\s*([\w-]+)/i', $text, $ac) ? $ac[1] : null;

        return $this->line('M-Pesa', $ref[1], 'KES', $amount[1], $payee, ['phone' => $phone, 'till' => $till, 'account' => $account],
            $this->date("{$d[1]} {$d[2]} {$d[3]}"), Carbon::parse($d[4].(isset($d[5]) ? " {$d[5]}" : ''))->format('H:i'), null);
    }

    private function line(string $via, ?string $ref, string $currency, string $amount, string $payee, array $details, string $date, ?string $time, ?string $purpose): string
    {
        $parts = ["Transfer slip ({$via}) ref ".($ref ?: 'none').": {$currency} ".number_format((float) str_replace(',', '', $amount), 2).' to '.trim($payee, ' ,.')];
        foreach ($details as $key => $value) {
            if ($value) {
                $parts[] = "{$key} ".trim($value, ' ,.');
            }
        }

        return implode(', ', $parts).', on '.$date.($time ? " at {$time}" : '').'.'.($purpose ? ' For: '.trim($purpose, ' .').'.' : '');
    }

    /** "18 Jun 2026", "25-02-2025" → "18/06/2026" (day first, as MessageParser reads it). */
    private function date(string $value): ?string
    {
        foreach (['j M Y', 'd-m-Y', 'd/m/Y', 'Y-m-d'] as $format) {
            try {
                return Carbon::createFromFormat('!'.$format, trim($value))->format('d/m/Y');
            } catch (\Throwable) {
            }
        }

        return null;
    }
}
