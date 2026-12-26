<?php

namespace Tests\Feature;

use App\Models\Bill;
use App\Models\BudgetItem;
use App\Models\BudgetPayment;
use App\Models\Document;
use App\Models\Task;
use App\Models\User;
use App\Models\Vendor;
use App\Models\Wedding;
use App\Services\Documents\DocumentReader;
use App\Services\Documents\FieldNormaliser;
use App\Services\Documents\UnavailableDocumentReader;
use App\Tenancy\CurrentWedding;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\Fakes\FakeDocumentReader;
use Tests\TestCase;

/**
 * Phase 1 of the v2 plan (docs/naoa-v2-plan.md): upload a vendor's invoice,
 * review what was read, confirm it into the budget; recognise a revised
 * invoice in either order and the same file uploaded twice.
 *
 * The figures are a real make-up artist's two invoices for one wedding: a
 * first one (bridal make-up and transport, 6,500 deposit, 15,000 balance) and
 * a revision adding five people (42,500 balance). The reader is faked so the
 * tests don't call the API.
 */
class DocumentIntakeTest extends TestCase
{
    private User $owner;

    private FakeDocumentReader $reader;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        $this->owner = User::factory()->create();
        $this->reader = new FakeDocumentReader([
            'FIRST' => self::firstInvoice(),
            'REVISED' => self::revisedInvoice(),
        ]);
        $this->app->instance(DocumentReader::class, $this->reader);
    }

    public static function firstInvoice(): array
    {
        return [
            'kind' => 'invoice', 'wedding_related' => true,
            'vendor' => ['name' => 'Glow by Example', 'phone' => '+254 700 000 362', 'email' => null, 'kra_pin' => null],
            'client_name' => 'Amina Example', 'number' => null, 'issued_on' => '2026-09-30', 'due_on' => null, 'currency' => 'KSHS',
            'lines' => [
                ['description' => 'Bridal makeup', 'quantity' => null, 'unit_price' => null, 'amount' => 18000],
                ['description' => 'Transport', 'quantity' => null, 'unit_price' => null, 'amount' => 3500],
            ],
            'deposit_paid' => 6500, 'total' => 21500, 'balance' => 15000,
            'payment_details' => [
                ['method' => 'mpesa_number', 'number' => '+254 700 000 362', 'account' => null],
                ['method' => 'mpesa_paybill', 'number' => '247247', 'account' => '0710194669981'],
            ],
            'category' => 'beauty', 'notes' => null,
        ];
    }

    public static function revisedInvoice(): array
    {
        return [
            'issued_on' => '2026-11-09', 'client_name' => 'Amina',
            'lines' => [
                ['description' => 'Bride’s makeup', 'quantity' => null, 'unit_price' => null, 'amount' => 18000],
                ['description' => '5 extra people each @ 5,500', 'quantity' => 5, 'unit_price' => 5500, 'amount' => 27500],
                ['description' => 'Transport to and from', 'quantity' => null, 'unit_price' => null, 'amount' => 3500],
            ],
            'total' => 49000, 'balance' => 42500,
        ] + self::firstInvoice();
    }

    private function upload(string $marker, string $name = 'invoice.pdf'): array
    {
        $file = UploadedFile::fake()->createWithContent($name, "%PDF-1.4\n% {$marker}\n%%EOF\n");

        return $this->actingAs($this->owner, 'sanctum')
            ->post('/api/documents', ['files' => [$file]], ['Accept' => 'application/json'])
            ->assertCreated()->json('data.0');
    }

    private function confirm(int $id, array $body = []): array
    {
        return $this->actingAs($this->owner, 'sanctum')
            ->postJson("/api/documents/{$id}/confirm", $body)->assertOk()->json('data');
    }

    public function test_an_invoice_is_read_checked_and_waits_for_review(): void
    {
        $doc = $this->upload('REVISED');

        $this->assertSame('needs_review', $doc['status']);
        $this->assertSame(['uploaded', 'reading', 'checking', 'matching', 'ready'], array_column($doc['stage_log'], 'stage'));
        $this->assertSame('create', $doc['extraction']['matches']['vendor']['action']);
        $this->assertSame('new', $doc['extraction']['matches']['bill']['action']);
        $this->assertSame('KES', $doc['extraction']['fields']['currency']);
        $this->assertTrue(collect($doc['extraction']['checks'])->every('ok'));
        // Nothing reaches the budget before a person confirms.
        $this->assertDatabaseCount('budget_items', 0);
        $this->assertDatabaseCount('vendors', 0);
    }

    public function test_confirming_creates_the_vendor_budget_line_deposit_and_balance_todo(): void
    {
        $doc = $this->upload('REVISED');
        $data = $this->confirm($doc['id']);

        $this->assertSame('confirmed', $data['document']['status']);
        $vendor = Vendor::sole();
        $this->assertSame('Glow by Example', $vendor->name);
        $this->assertCount(2, $vendor->payment_methods);

        $item = BudgetItem::sole();
        $this->assertSame('beauty', $item->category);
        $this->assertSame($vendor->id, $item->vendor_id);
        $this->assertSame(49000.0, $item->cost);
        $this->assertSame(6500.0, $item->paid);
        $this->assertSame(42500.0, $item->balance);

        $payment = BudgetPayment::sole();
        $this->assertSame('document', $payment->source);
        $this->assertSame($doc['id'], $payment->document_id);

        $task = Task::sole();
        $this->assertSame('Pay the balance of KES 42,500 to Glow by Example', $task->title);
        $this->assertStringContainsString('M-Pesa paybill: 247247, account 0710194669981', $task->notes);
        $this->assertSame($item->id, $task->budget_item_id);

        $bill = Bill::sole();
        $this->assertSame('current', $bill->status);
        $this->assertCount(3, $bill->lines);
    }

    public function test_an_earlier_version_uploaded_later_is_kept_as_history_only(): void
    {
        $this->confirm($this->upload('REVISED')['id']);

        $older = $this->upload('FIRST', 'first-invoice.pdf');
        $this->assertSame('older', $older['extraction']['matches']['bill']['action']);
        $this->assertSame('existing', $older['extraction']['matches']['vendor']['action']);
        $this->assertSame('already_recorded', $older['extraction']['matches']['deposit']['action']);

        $this->confirm($older['id']);

        $item = BudgetItem::sole();
        $this->assertSame(49000.0, $item->cost);
        $this->assertSame(42500.0, $item->balance);
        $this->assertSame(1, BudgetPayment::count()); // the deposit isn't counted twice
        $this->assertSame(1, Vendor::count());
        $this->assertSame(['current', 'superseded'], Bill::orderBy('id')->pluck('status')->all());
        $current = Bill::where('status', 'current')->sole();
        $this->assertSame(Bill::where('status', 'superseded')->sole()->id, $current->version_of_id);
        $this->assertSame('Pay the balance of KES 42,500 to Glow by Example', Task::sole()->title);
    }

    public function test_a_revised_invoice_replaces_the_first_one(): void
    {
        $this->confirm($this->upload('FIRST')['id']);
        $item = BudgetItem::sole();
        $this->assertSame(15000.0, $item->balance);
        $this->assertSame('Pay the balance of KES 15,000 to Glow by Example', Task::sole()->title);

        $revised = $this->upload('REVISED', 'revised.pdf');
        $this->assertSame('revise', $revised['extraction']['matches']['bill']['action']);
        $this->confirm($revised['id']);

        $item->refresh();
        $this->assertSame(49000.0, $item->cost);
        $this->assertSame(42500.0, $item->balance);
        $this->assertSame(1, BudgetPayment::count());
        $this->assertSame(1, BudgetItem::count());
        $this->assertSame('Pay the balance of KES 42,500 to Glow by Example', Task::sole()->title); // updated, not duplicated
        $this->assertSame('superseded', Bill::orderBy('id')->first()->status);
    }

    public function test_the_same_file_uploaded_twice_is_recognised_and_not_read_again(): void
    {
        $first = $this->upload('REVISED');
        $again = $this->upload('REVISED', 'copy-of-invoice.pdf');

        $this->assertSame('duplicate', $again['status']);
        $this->assertSame($first['id'], $again['duplicate_of_id']);
        $this->assertSame(1, $this->reader->calls);
    }

    public function test_the_same_bill_in_a_different_file_is_marked_duplicate_without_changing_the_budget(): void
    {
        $this->confirm($this->upload('REVISED')['id']);
        // A byte-identical file is caught at upload; a re-scan of the same bill is caught by matching.
        $this->reader->results['RESCAN'] = self::revisedInvoice();
        $rescan = $this->upload('RESCAN', 'rescan.pdf');
        $this->assertSame('duplicate', $rescan['extraction']['matches']['bill']['action']);

        $this->confirm($rescan['id']);
        $this->assertSame(1, Bill::count());
        $this->assertSame(42500.0, BudgetItem::sole()->balance);
        $this->assertSame('duplicate', Document::find($rescan['id'])->status);
    }

    public function test_sums_that_dont_add_up_are_flagged(): void
    {
        $this->reader->results['WRONG'] = ['total' => 50000] + self::revisedInvoice();
        $doc = $this->upload('WRONG');

        $failed = collect($doc['extraction']['checks'])->where('ok', false)->pluck('check')->all();
        $this->assertSame(['total', 'balance'], $failed);
    }

    public function test_when_reading_fails_the_details_can_be_entered_by_hand(): void
    {
        $this->app->instance(DocumentReader::class, new UnavailableDocumentReader);
        $doc = $this->upload('ANY');

        $this->assertSame('failed', $doc['status']);
        $this->assertStringContainsString('Enter the details by hand', $doc['error']);

        $this->confirm($doc['id'], ['fields' => self::revisedInvoice()]);
        $this->assertSame(42500.0, BudgetItem::sole()->balance);
        $this->assertSame('person', Document::find($doc['id'])->extraction->reader);
        // Everything typed in is kept, not only the amounts.
        $bill = Bill::sole();
        $this->assertSame('2026-11-09', $bill->issued_on->toDateString());
        $this->assertSame('+254 700 000 362', Vendor::sole()->phone);
        $this->assertCount(2, Vendor::sole()->payment_methods);
    }

    public function test_the_normaliser_cleans_amounts_dates_and_currency(): void
    {
        $fields = FieldNormaliser::normalise([
            'vendor' => ['name' => ' Glow '], 'currency' => 'Kshs', 'issued_on' => '09.11.2026',
            'lines' => [['description' => 'Make-up', 'amount' => '18,000'], ['description' => '', 'amount' => 5]],
            'deposit_paid' => '6,500',
        ]);

        $this->assertSame('Glow', $fields['vendor']['name']);
        $this->assertSame('KES', $fields['currency']);
        $this->assertNull($fields['issued_on']); // not ISO: left for the person to fill in
        $this->assertCount(1, $fields['lines']);
        $this->assertSame(18000.0, $fields['total']);
        $this->assertSame(11500.0, $fields['balance']);
        $this->assertSame(['total', 'balance'], $fields['derived']);
    }

    public function test_viewers_cannot_upload_and_other_weddings_cant_see_documents(): void
    {
        $viewer = User::factory()->viewer()->create();
        $file = UploadedFile::fake()->createWithContent('a.pdf', "%PDF-1.4\n% REVISED\n");
        $this->actingAs($viewer, 'sanctum')->post('/api/documents', ['files' => [$file]], ['Accept' => 'application/json'])->assertForbidden();

        $doc = $this->upload('REVISED');
        $other = Wedding::factory()->create();
        CurrentWedding::set($other);
        $otherOwner = User::factory()->create();
        $this->actingAs($otherOwner, 'sanctum')->withHeader('X-Wedding', $other->slug)
            ->getJson("/api/documents/{$doc['id']}")->assertNotFound();
    }
}
