<?php

namespace Tests\Feature;

use App\Models\BudgetItem;
use App\Models\BudgetPayment;
use App\Models\Task;
use App\Models\User;
use App\Models\Vendor;
use App\Services\Payments\MessageReconciler;
use App\Services\Payments\MessageTranscriber;
use App\Services\Payments\TransferSlipReader;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\UploadedFile;
use Okjt\Kit\Payments\MessageParser;
use Tests\TestCase;

/**
 * Phase 3 of the v2 plan (docs/naoa-v2-plan.md): pasted M-Pesa and bank
 * messages. The message wording is copied from real Kenyan messages (the
 * Najenga samples); private individuals' names, phone numbers and accounts
 * are replaced. Businesses keep their real names.
 */
class PaymentMessageTest extends TestCase
{
    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        $this->owner = User::factory()->create();
    }

    private function parse(string $text): array
    {
        return $this->actingAs($this->owner, 'sanctum')->postJson('/api/payment-messages/parse', ['text' => $text])->assertOk()->json('data');
    }

    private function confirm(string $text, array $rows): array
    {
        return $this->actingAs($this->owner, 'sanctum')->postJson('/api/payment-messages/confirm', ['text' => $text, 'rows' => $rows])->assertOk()->json();
    }

    /** A vendor with a budget line, the way Phases 1–2 leave them. */
    private function vendorWithLine(string $name, float $cost, array $methods, ?string $phone = null): array
    {
        $vendor = Vendor::create(['name' => $name, 'phone' => $phone, 'payment_methods' => $methods]);
        $item = BudgetItem::factory()->create(['name' => "Costs – {$name}", 'vendor' => $name, 'estimated' => $cost, 'actual' => $cost]);
        $item->forceFill(['vendor_id' => $vendor->id])->save();

        return [$vendor, $item];
    }

    public function test_every_message_family_is_read(): void
    {
        $parse = fn (string $m) => app(MessageParser::class)->parseOne($m);

        $send = $parse('UB6005SZ1Y Confirmed. Ksh9,120.00 sent to JOHN KAMAU 0712345678 on 6/2/26 at 4:01 PM. New M-PESA balance is Ksh1,668.14. Transaction cost, Ksh108.00.');
        $this->assertSame(['mpesa_send', 9120.0, 'JOHN KAMAU', '0712345678', 'UB6005SZ1Y', '2026-02-06 16:01', 108.0],
            [$send['kind'], $send['amount'], $send['payee'], $send['phone'], $send['mpesa_ref'], $send['at'], $send['cost']]);

        $till = $parse('UJU0002EWF Confirmed. Ksh6,000.00 paid to EXAMPLE RETAIL LTD - EXAMPLE ROAD. on 30/10/26 at 8:08 AM.');
        $this->assertSame(['mpesa_till', 6000.0, 'EXAMPLE RETAIL LTD - EXAMPLE ROAD', '2026-10-30 08:08'], [$till['kind'], $till['amount'], $till['payee'], $till['at']]);

        $paybill = $parse('UK1000CPUM Confirmed. Ksh25,950.00 sent to Equity Paybill Account for account 200076 on 1/11/26 at 1:38 PM');
        $this->assertSame(['mpesa_paybill', 25950.0, '200076'], [$paybill['kind'], $paybill['amount'], $paybill['account']]);

        $toBank = $parse('Ksh 70872.00 sent to KCB account JANE WANJIRU 8000078 has been received on 08/07/2026 at 09:35 PM. M-PESA Ref UG80034JM8. To reverse this transaction, SMS this message to 16120');
        $this->assertSame(['mpesa_to_bank', 'KCB', '8000078', 'UG80034JM8'], [$toBank['kind'], $toBank['bank'], $toBank['bank_account'], $toBank['mpesa_ref']]);

        $bankMpesa = $parse('Dear Account Holder, your MPESA transfer of KES. 100000.00 to Peter Otieno (254711222333) has been processed successfully. MPESA ref number UB2005HAB6. NCBA, Go for it.');
        $this->assertSame(['bank_to_mpesa', 100000.0, 'Peter Otieno', 'NCBA', 'UB2005HAB6'], [$bankMpesa['kind'], $bankMpesa['amount'], $bankMpesa['payee'], $bankMpesa['bank'], $bankMpesa['mpesa_ref']]);

        $debit = $parse('Your account 600****019 has been debited with KES 100,000.00 on 06/02/2026 at 11:44. Ref: FTC260206LZEV. For queries, call 0711056444');
        $this->assertSame(['bank_debit', 100000.0, 'FTC260206LZEV', '2026-02-06 11:44'], [$debit['kind'], $debit['amount'], $debit['bank_ref'], $debit['at']]);

        $pesalink = $parse('KES 573,451 sent to EXAMPLE ENTERPRISES LI A/C ****7877. Pesalink is available 24/7. NO CUT OFF TIME.');
        $this->assertSame(['pesalink', 573451.0, '****7877'], [$pesalink['kind'], $pesalink['amount'], $pesalink['bank_account']]);

        $deposit = $parse('Dear Account Holder, You have deposited KES42440.0 MPESA ref UG600A5SCT to account XX7199 for EXAMPLE ELECTRICALS LIMITED through Absa Bank Kenya PLC');
        $this->assertSame(['mpesa_to_bank', 42440.0, 'XX7199', 'EXAMPLE ELECTRICALS LIMITED'], [$deposit['kind'], $deposit['amount'], $deposit['bank_account'], $deposit['payee']]);

        $ncbaPaybill = $parse('Dear NCBA Bank M-pesa, you have sent Ksh. 22130.0 to EXAMPLE VENTURES LTD for 40000062 on 02/11/2026 at 17:58:10. MPESA Ref. UBB0083IGZ.');
        $this->assertSame(['bank_to_paybill', '40000062', '2026-11-02 17:58'], [$ncbaPaybill['kind'], $ncbaPaybill['account'], $ncbaPaybill['at']]);

        $ncbaTill = $parse('KES 85870.00 Mpesa Payment to EXHARDWARE-800312 from NCBA Bank M-pesa - - 254700000000 was successful on 08/10/25 01:10 PM. REF TJ80029W8P.');
        $this->assertSame(['bank_to_till', 'EXHARDWARE', '800312', '2025-10-08 13:10'], [$ncbaTill['kind'], $ncbaTill['payee'], $ncbaTill['till'], $ncbaTill['at']]);

        $this->assertSame('unknown', $parse('Hi, the timber is ready for transporting to the site.')['kind']);
        $this->assertSame('info', $parse('Ksh500.00 has been used from your Fuliza M-PESA limit. Access fee charged Ksh5.00.')['kind']);
    }

    public function test_a_bank_debit_and_its_mpesa_message_count_once(): void
    {
        [, $item] = $this->vendorWithLine('Peter Otieno Transport', 250000, [['method' => 'mpesa_number', 'number' => '0711 222 333', 'account' => null]]);
        $text = "Dear Account Holder, your MPESA transfer of KES. 100000.00 to Peter Otieno (254711222333) has been processed successfully. MPESA ref number UB2005HAB6. NCBA, Go for it.\n\nYour account 600****019 has been debited with KES 100,000.00 on 06/02/2026 at 11:44. Ref: FTC260206LZEV. For queries, call 0711056444";

        $rows = $this->parse($text)['rows'];
        $this->assertCount(1, $rows);
        $this->assertSame(['UB2005HAB6', 'FTC260206LZEV', '2026-02-06 11:44'], [$rows[0]['mpesa_ref'], $rows[0]['bank_ref'], $rows[0]['at']]);
        $this->assertSame('phone number', $rows[0]['vendor']['matched_by']);
        $this->assertSame($item->id, $rows[0]['budget_item']['id']);

        $this->confirm($text, [['index' => $rows[0]['index'], 'action' => 'record', 'budget_item_id' => $item->id]]);
        $payment = BudgetPayment::sole();
        $this->assertSame(['UB2005HAB6', 'FTC260206LZEV', 'message', 'mpesa'], [$payment->reference, $payment->bank_reference, $payment->source, $payment->method]);
        $this->assertSame(150000.0, $item->fresh()->balance);
    }

    public function test_a_bill_paid_in_two_parts_is_grouped_and_settles_the_line(): void
    {
        [, $item] = $this->vendorWithLine('Example Steel Mills', 179600, [['method' => 'mpesa_paybill', 'number' => '542542', 'account' => '11110']]);
        Task::create(['title' => 'Pay the balance of KES 179,600 to Example Steel Mills', 'category' => 'budget', 'budget_item_id' => $item->id]);
        $text = "KES 150,000.00 paid to EXAMPLE STEEL MILLS LIMITED-HARDWARE DIVISION COLLECTION ACCOUNT, NAIROBI (Acc 11110) on 10/06/26 at 03:02 PM Ref: UFA0076GN2. Enquiries, call 0719088000\nKES 29,600.00 paid to EXAMPLE STEEL MILLS LIMITED-HARDWARE DIVISION COLLECTION ACCOUNT, NAIROBI (Acc 11110) on 10/06/26 at 03:06 PM Ref: UFA0076CAO. Enquiries, call 0719088000";

        $rows = $this->parse($text)['rows'];
        $this->assertCount(2, $rows);
        $this->assertSame([1, 2], array_column(array_column($rows, 'group'), 'part'));
        $this->assertSame(179600, (int) $rows[0]['group']['total']);
        $this->assertSame('paybill account', $rows[0]['vendor']['matched_by']);

        $this->confirm($text, array_map(fn ($r) => ['index' => $r['index'], 'action' => 'record', 'budget_item_id' => $item->id], $rows));
        $this->assertSame(0.0, $item->fresh()->balance);
        $this->assertSame(['Part 1 of 2', 'Part 2 of 2'], BudgetPayment::orderBy('id')->pluck('note')->all());
        $this->assertNotNull(Task::sole()->completed_at);
    }

    public function test_masked_bank_accounts_match_the_vendors_full_account(): void
    {
        $reconciler = app(MessageReconciler::class);
        $this->assertTrue($reconciler->maskMatches('14XXXXXX0217', '1486010217'));
        $this->assertFalse($reconciler->maskMatches('14XXXXXX0217', '1486010218'));
        $this->assertTrue($reconciler->maskMatches('****7877', '0100007877'));
        $this->assertFalse($reconciler->maskMatches('****77', '0100007877')); // too few digits to trust

        [, $item] = $this->vendorWithLine('Example Enterprises', 600000, [['method' => 'bank', 'number' => '0100007877', 'account' => null]]);
        $row = $this->parse('KES 573,451 sent to EXAMPLE ENTERPRISES LI A/C ****7877. Pesalink is available 24/7. NO CUT OFF TIME.')['rows'][0];
        $this->assertSame('bank account', $row['vendor']['matched_by']);
        $this->assertSame($item->id, $row['budget_item']['id']);
        $this->assertSame('bank', $row['channel']);
    }

    public function test_a_payment_already_recorded_isnt_recorded_again(): void
    {
        [, $item] = $this->vendorWithLine('Example Hardware', 100000, [['method' => 'mpesa_till', 'number' => '800312', 'account' => null]]);
        $text = 'KES 85870.00 Mpesa Payment to EXHARDWARE-800312 from NCBA Bank M-pesa - - 254700000000 was successful on 08/10/25 01:10 PM. REF TJ80029W8P.';
        $row = $this->parse($text)['rows'][0];
        $this->assertSame('till number', $row['vendor']['matched_by']);
        $this->confirm($text, [['index' => $row['index'], 'action' => 'record', 'budget_item_id' => $item->id]]);

        $again = $this->parse($text)['rows'][0];
        $this->assertSame('duplicate', $again['action']);
        $this->confirm($text, [['index' => $again['index'], 'action' => 'record', 'budget_item_id' => $item->id]]);
        $this->assertSame(1, BudgetPayment::count());
    }

    public function test_a_reversed_payment_stops_counting_as_paid(): void
    {
        [, $item] = $this->vendorWithLine('Grace Makeup', 20000, [], '0722000111');
        $paid = 'UK1000CO5A Confirmed. Ksh7,000.00 sent to GRACE MAKEUP 0722000111 on 1/11/26 at 1:30 PM.';
        $this->confirm($paid, [['index' => 0, 'action' => 'record', 'budget_item_id' => $item->id]]);
        $this->assertSame(7000.0, $item->fresh()->paid);

        $reversal = 'UK2R11XYZA Confirmed. Transaction UK1000CO5A has been reversed. Your M-PESA balance is Ksh9,100.00.';
        $row = $this->parse($reversal)['rows'][0];
        $this->assertSame('reverse', $row['action']);
        $this->confirm($reversal, [['index' => $row['index'], 'action' => 'reverse']]);

        $this->assertSame('reversed', BudgetPayment::sole()->status);
        $this->assertSame(0.0, $item->fresh()->paid);
        $this->assertSame(0, (int) $this->actingAs($this->owner, 'sanctum')->getJson('/api/budget')->json('data.summary.totals.paid'));
    }

    public function test_unrelated_text_and_unknown_payees_are_left_for_a_person(): void
    {
        $data = $this->parse("Good morning, please send the funds for the cement.\n\nUB6005SZ1Y Confirmed. Ksh9,120.00 sent to JOHN KAMAU 0712345678 on 6/2/26 at 4:01 PM.");
        $this->assertCount(1, $data['skipped']);
        $this->assertSame('skip', $data['rows'][0]['action']);
        $this->assertNull($data['rows'][0]['vendor']);
        $this->assertSame('Choose a budget line, or skip it', $data['rows'][0]['message']);
    }

    /** A bank's SWIFT confirmation as its PDF text reads (the real layout; the sender is anonymised). */
    private function swiftSlip(string $ref, string $amount, string $time): string
    {
        return <<<TXT
            --------------------- Instance Type and Transmission --------------
                   Notification (Transmission) of Original sent to SWIFT (Ack)
             --------------------------- Message Text ---------------------------
                    20: Sender's Reference
                        {$ref}
                   23B: Bank Operation Code
                        CRED
                   32A: Val Dte/Curr/Interbnk Settld Amt
                        Date           : 18 Jun 2026
                        Currency       : KES ()
                        Amount         :      #{$amount}#
                   50K: Ordering Customer - Name & Address
                        /1234500019
                        JANE WANJIKU
                        NAIROBI
                   57A: Account With Institution - BIC
                        BARCKENXXXX
                   59: Beneficiary Customer - Name & Address
                        /0700000133
                        EXAMPLE TILE CENTRE LTD
                        KE/EXAMPLE TILE CENTRE LTD
                    70: Remittance Information
                        SANITARY WARE AND FITTINGS
                   71A: Details of Charges
                        SHA
            CBAFKENXXXX - 18/Jun/2026 {$time} - Page 1 of 1
            TXT;
    }

    public function test_transfer_slips_are_read_without_ai(): void
    {
        $slips = app(TransferSlipReader::class);

        $this->assertSame(
            'Transfer slip (SWIFT) ref FTC260618ZBAV: KES 210,965.00 to EXAMPLE TILE CENTRE LTD, account 0700000133, bank ABSA, on 18/06/2026 at 09:20. For: SANITARY WARE AND FITTINGS.',
            $slips->fromText($this->swiftSlip('FTC260618ZBAV', '210965.00', '9:20:50 AM')),
        );

        // NCBA Connect e-receipt, as the PDF's text comes out (columns run together).
        $pesalink = "NCBA Connect \nDomestic Funds Transfer\n Electronic Receipt owns no official legal effect. \n1\nNCBA Connect Reference \nNumber\n100000000335129 Host Reference Number FT25056R0061\n"
            ."Debit Account Number XXXXXXX012\tCustomer Name JANE WANJIKU\nMode of Payment PESALINK \tTransfer Amount 832,310.00 Kenyan Shilling\n"
            ."Beneficiary Bank Name KENYA COMMERCIAL \nBANK\n Beneficiary Bank Code 40401000\nBeneficiary Name EXAMPLE STEEL MILLS LTD Beneficiary Account No. 1290000073\n"
            ."Value Date\t25-02-2025\tNarrative\tBUILDING MATERIALS";
        $this->assertSame(
            'Transfer slip (PesaLink) ref FT25056R0061: KES 832,310.00 to EXAMPLE STEEL MILLS LTD, account 1290000073, bank KENYA COMMERCIAL BANK, on 25/02/2025. For: BUILDING MATERIALS.',
            $slips->fromText($pesalink),
        );

        // Safaricom's emailed M-Pesa receipt: the first phone is the sender's, the masked one the payee's.
        $receipt = "https://www.safaricom.co.ke\n \nHi JANE, \nTotal Amount Paid: \nKES 4,000\nPhone Number: 0711 000 111\nDate: 20th Mar 2025 5:46 PM\n"
            ."Sent To: PETER OTIENO \nMWANGI\nTransaction No: TCK000RX0D\nPayment Type: Send Money\nPhone Number: 254722***452";
        $line = $slips->fromText($receipt);
        $this->assertSame('Transfer slip (M-Pesa) ref TCK000RX0D: KES 4,000.00 to PETER OTIENO MWANGI, phone 254722***452, on 20/03/2025 at 17:46.', $line);

        $read = app(MessageParser::class)->parseOne($line);
        $this->assertSame(['transfer_slip', 'mpesa', 4000.0, 'TCK000RX0D', '254722***452', '2025-03-20 17:46'],
            [$read['kind'], $read['channel'], $read['amount'], $read['mpesa_ref'], $read['phone'], $read['at']]);

        $this->assertNull($slips->fromText('INTERIM PAYMENT CERTIFICATE NO. 3 — amount certified KES 1,200,000'));
    }

    public function test_two_swift_slips_for_one_bill_are_read_from_pdfs_and_grouped(): void
    {
        [, $item] = $this->vendorWithLine('Example Tile Centre Ltd', 710965, [['method' => 'bank', 'number' => '0700000133', 'account' => null]]);
        $pdf = fn (string $text, string $name) => UploadedFile::fake()->createWithContent($name, Pdf::loadHTML('<pre>'.e($text).'</pre>')->output());

        $read = $this->actingAs($this->owner, 'sanctum')->post('/api/payment-messages/read-files', ['files' => [
            $pdf($this->swiftSlip('FTC260618ZACQ', '500000.00', '9:17:39 AM'), 'payment-1.pdf'),
            $pdf($this->swiftSlip('FTC260618ZBAV', '210965.00', '9:20:50 AM'), 'payment-2.pdf'),
        ]], ['Accept' => 'application/json'])->assertOk()->json('data');

        $this->assertSame([1, 1], array_column($read['files'], 'found'));
        $this->assertSame(['text', 'text'], array_column($read['files'], 'read_by'));

        $rows = $this->parse($read['text'])['rows'];
        $this->assertSame(['bank account', 'bank account'], array_column(array_column($rows, 'vendor'), 'matched_by'));
        $this->assertSame([$item->id, $item->id], array_column(array_column($rows, 'budget_item'), 'id'));
        $this->assertSame([710965.0, 710965.0], array_map(fn ($r) => (float) $r['group']['total'], $rows));

        $this->confirm($read['text'], array_map(fn ($r) => ['index' => $r['index'], 'action' => 'record', 'budget_item_id' => $item->id], $rows));
        $this->assertSame(0.0, $item->fresh()->balance);
        $payment = BudgetPayment::where('reference', 'FTC260618ZBAV')->first();
        $this->assertSame(['bank', 'Part 2 of 2 · SANITARY WARE AND FITTINGS'], [$payment->method, $payment->note]);
    }

    public function test_screenshots_are_copied_by_the_transcriber_and_read_like_pasted_text(): void
    {
        [$vendor, $item] = $this->vendorWithLine('Peter Otieno Mwangi', 4000, [], '0722 333 452');
        $this->app->instance(MessageTranscriber::class, new class implements MessageTranscriber
        {
            public function transcribe(string $mime, string $contents): array
            {
                return ['TCK000RX0D Confirmed. Ksh4,000.00 sent to PETER OTIENO MWANGI 0722333452 on 20/3/25 at 5:46 PM. New M-PESA balance is Ksh1,200.00. Transaction cost, Ksh52.00.'];
            }
        });

        $read = $this->actingAs($this->owner, 'sanctum')->post('/api/payment-messages/read-files', ['files' => [
            UploadedFile::fake()->image('screenshot.jpg'),
        ]], ['Accept' => 'application/json'])->assertOk()->json('data');

        $this->assertSame(['reader', 1], [$read['files'][0]['read_by'], $read['files'][0]['found']]);
        $row = $this->parse($read['text'])['rows'][0];
        $this->assertSame([$vendor->id, 'phone number', $item->id], [$row['vendor']['id'], $row['vendor']['matched_by'], $row['budget_item']['id']]);
    }

    public function test_a_masked_phone_on_a_receipt_matches_the_vendor(): void
    {
        [$vendor] = $this->vendorWithLine('Glow by Example', 4000, [], '0722 333 452');
        $row = $this->parse('Transfer slip (M-Pesa) ref TCK000RX0D: KES 4,000.00 to Q MAKEUP, phone 254722***452, on 20/03/2025 at 17:46.')['rows'][0];

        $this->assertSame([$vendor->id, 'phone number'], [$row['vendor']['id'], $row['vendor']['matched_by']]);
    }

    public function test_without_automatic_reading_a_screenshot_says_to_paste_the_text(): void
    {
        $read = $this->actingAs($this->owner, 'sanctum')->post('/api/payment-messages/read-files', ['files' => [
            UploadedFile::fake()->image('screenshot.png'),
        ]], ['Accept' => 'application/json'])->assertOk()->json('data');

        $this->assertSame('', $read['text']);
        $this->assertStringContainsString('paste it instead', $read['files'][0]['error']);
    }

    public function test_viewers_cannot_record_payments(): void
    {
        $viewer = User::factory()->viewer()->create();
        $this->actingAs($viewer, 'sanctum')->postJson('/api/payment-messages/confirm', ['text' => 'x', 'rows' => []])->assertForbidden();
    }
}
