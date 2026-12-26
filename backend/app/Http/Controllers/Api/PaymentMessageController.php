<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\BudgetItem;
use App\Models\BudgetPayment;
use App\Services\Documents\DocumentReadException;
use App\Services\Documents\PaymentApplier;
use App\Services\Payments\MessageReconciler;
use App\Services\Payments\PaymentFileReader;
use App\Tenancy\CurrentWedding;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/**
 * Paste M-Pesa or bank messages: Naoa reads them (no AI), proposes what each
 * payment is for, and records the ones a person accepts. The pasted text is
 * not stored; only the payments recorded from it are.
 */
class PaymentMessageController extends Controller
{
    use ApiResponse;

    public function __construct(private MessageReconciler $reconciler, private PaymentApplier $payments) {}

    public function parse(Request $request): JsonResponse
    {
        $validated = $request->validate(['text' => 'required|string|max:50000']);

        return $this->successResponse($this->reconciler->reconcile($validated['text']));
    }

    /**
     * Screenshots and transfer slips: each file becomes message text, which
     * the page adds to the box and reads like pasted text. Files aren't kept.
     */
    public function readFiles(Request $request, PaymentFileReader $reader): JsonResponse
    {
        $request->validate([
            'files' => 'required|array|min:1|max:10',
            'files.*' => 'file|mimetypes:application/pdf,image/jpeg,image/png,image/webp|max:10240',
        ]);

        $messages = [];
        $files = [];
        foreach ($request->file('files') as $file) {
            try {
                $read = $reader->read($file->getMimeType(), $file->get());
                $messages = [...$messages, ...$read['messages']];
                $files[] = ['name' => $file->getClientOriginalName(), 'found' => count($read['messages']), 'read_by' => $read['read_by'],
                    'error' => $read['messages'] ? null : 'No payment found in this file'];
            } catch (DocumentReadException $e) {
                $files[] = ['name' => $file->getClientOriginalName(), 'found' => 0, 'read_by' => null, 'error' => $e->getMessage()];
            }
        }

        return $this->successResponse(['text' => implode("\n\n", $messages), 'files' => $files]);
    }

    /**
     * Record the accepted rows. The text is read again here, so what is saved
     * is exactly what was parsed, with the person's choice of budget line.
     */
    public function confirm(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'text' => 'required|string|max:50000',
            'rows' => 'required|array|max:200',
            'rows.*.index' => 'required|integer|min:0',
            'rows.*.action' => ['required', Rule::in(['record', 'reverse', 'skip'])],
            'rows.*.budget_item_id' => ['nullable', 'integer', Rule::exists(BudgetItem::class, 'id')->where('wedding_id', CurrentWedding::id())],
        ]);

        $parsed = collect($this->reconciler->reconcile($validated['text'])['rows'])->keyBy('index');
        $recorded = 0;
        $reversed = 0;
        $touched = [];

        DB::transaction(function () use ($validated, $parsed, &$recorded, &$reversed, &$touched) {
            foreach ($validated['rows'] as $choice) {
                $row = $parsed->get($choice['index']);
                if (! $row || $choice['action'] === 'skip' || $row['action'] === 'duplicate') {
                    continue;
                }

                if ($choice['action'] === 'reverse' && $row['kind'] === 'reversal' && $row['payment_id']) {
                    $payment = BudgetPayment::find($row['payment_id']);
                    $payment?->forceFill(['status' => 'reversed', 'note' => trim(($payment->note ?? '').' · reversed', ' ·')])->save();
                    $touched[$payment?->budget_item_id] = true;
                    $reversed++;

                    continue;
                }

                if ($choice['action'] !== 'record' || $row['kind'] === 'reversal' || empty($choice['budget_item_id'])) {
                    continue;
                }
                $item = BudgetItem::findOrFail($choice['budget_item_id']);
                $payment = $item->payments()->create([
                    'amount' => $row['amount'],
                    'paid_on' => substr($row['at'] ?? now()->toDateString(), 0, 10),
                    'method' => $row['channel'] === 'bank' ? 'bank' : 'mpesa',
                    'reference' => $row['mpesa_ref'] ?? $row['bank_ref'],
                    'note' => implode(' · ', array_filter([
                        $row['group'] ? "Part {$row['group']['part']} of {$row['group']['of']}" : null,
                        $row['purpose'] ?? null,
                    ])) ?: null,
                ]);
                $payment->forceFill([
                    'source' => 'message',
                    'bank_reference' => $row['mpesa_ref'] ? $row['bank_ref'] : null,
                    'payee' => $row['payee'],
                ])->save();
                $touched[$item->id] = true;
                $recorded++;
            }
        });

        foreach (array_keys(array_filter($touched)) as $itemId) {
            if ($item = BudgetItem::find($itemId)) {
                $this->payments->afterPayment($item, $request->user()->id);
            }
        }

        $message = trim(($recorded ? "{$recorded} ".($recorded === 1 ? 'payment' : 'payments').' recorded' : '').($reversed ? " · {$reversed} reversed" : ''), ' ·') ?: 'Nothing to record';

        return $this->successResponse(['recorded' => $recorded, 'reversed' => $reversed], $message);
    }
}
