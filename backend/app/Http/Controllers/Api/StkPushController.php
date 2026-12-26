<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\BudgetItem;
use App\Models\PaymentStage;
use App\Models\Storefront;
use App\Models\Vendor;
use App\Payments\StorefrontPaybills;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Okjt\Kit\Payments\Mpesa\Mpesa;
use Okjt\Kit\Payments\Mpesa\MpesaPayment;

/**
 * Payment Level 1 (plan §4.5, Phase 7, GATED behind the `mpesa` switch):
 * prompting a payer's phone to pay a vendor's own shortcode and following
 * the result, a vendor setting up their shortcode, and Naoa staff marking it
 * live once the shortcode's Business Administrator has approved Naoa's app.
 *
 * The prompt itself is the OKJT kit's M-Pesa (Okjt\Kit\Payments\Mpesa),
 * paying the vendor's storefront as its payee (StorefrontPaybills); the
 * kit's MpesaController answers Safaricom's callback, and a paid prompt
 * becomes a budget payment in RecordStkPayment.
 */
class StkPushController extends Controller
{
    public function __construct(private Mpesa $mpesa) {}

    public function start(Request $request, BudgetItem $item): JsonResponse
    {
        $data = $request->validate([
            'phone' => 'required|string|max:20',
            'amount' => 'required|numeric|min:1',
            'payment_stage_id' => 'nullable|integer',
        ]);
        $stage = isset($data['payment_stage_id']) ? PaymentStage::where('budget_item_id', $item->id)->findOrFail($data['payment_stage_id']) : null;

        $storefront = Vendor::find($item->vendor_id)?->storefront;
        abort_unless($storefront && $storefront->takesStkPush(), 422, 'This vendor can’t be paid by M-Pesa prompt on Naoa. Pay them directly and record the payment.');
        $outstanding = round(max(0, (float) $item->fresh('payments')->balance), 2);
        abort_if($data['amount'] > $outstanding, 422, sprintf('Enter an amount between KES 1 and what’s left to pay (KES %s).', number_format($outstanding)));

        $payment = $this->mpesa->start($data['phone'], (int) round($data['amount']), 'NAOA'.$item->id, 'Wedding', $item,
            array_filter(['payment_stage_id' => $stage?->id]), $request->user()->id, StorefrontPaybills::payeeFor($storefront));

        return response()->json(['data' => $this->present($payment)], 201);
    }

    /** A prompt's progress, for anyone who can see this wedding's budget. */
    public function show(string $stkRequest): JsonResponse
    {
        return response()->json(['data' => $this->present(MpesaPayment::findOrFail($stkRequest))]);
    }

    /** A vendor gives Naoa their shortcode and its passkey; it stays "requested" until Naoa staff mark it live. */
    public function vendorSetup(Request $request): JsonResponse
    {
        $s = MyStorefrontController::storefrontFor($request->user());
        abort_unless($s, 404);
        $data = $request->validate([
            'shortcode' => 'required|digits_between:5,7',
            'type' => ['required', Rule::in(['paybill', 'till'])],
            'passkey' => 'required|string|max:200',
        ]);
        $s->update(['stk_shortcode' => $data['shortcode'], 'stk_shortcode_type' => $data['type'], 'stk_passkey' => $data['passkey'], 'stk_status' => 'requested', 'stk_live_at' => null]);

        return response()->json(['data' => ['stk_status' => $s->stk_status, 'stk_shortcode' => $s->stk_shortcode, 'stk_shortcode_type' => $s->stk_shortcode_type]]);
    }

    public function consoleSetStatus(Request $request, Storefront $storefront): JsonResponse
    {
        $data = $request->validate(['status' => ['required', Rule::in(['live', 'revoked'])]]);
        abort_if($data['status'] === 'live' && (! $storefront->stk_shortcode || ! $storefront->stk_passkey), 422, 'The vendor hasn’t given a shortcode and passkey yet.');
        $storefront->update(['stk_status' => $data['status'], 'stk_live_at' => $data['status'] === 'live' ? now() : null]);

        return response()->json(['data' => ['stk_status' => $storefront->stk_status, 'stk_live_at' => $storefront->stk_live_at?->toIso8601String()]]);
    }

    /** The kit's shape, with the budget line, stage and recorded payment this prompt is for. */
    private function present(MpesaPayment $p): array
    {
        return $p->present() + [
            'budget_item_id' => $p->payable_id ? (int) $p->payable_id : null,
            'payment_stage_id' => $p->meta['payment_stage_id'] ?? null,
            'budget_payment_id' => $p->meta['budget_payment_id'] ?? null,
            'result_code' => $p->result_code,
        ];
    }
}
