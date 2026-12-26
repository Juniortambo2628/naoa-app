<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\BudgetItem;
use App\Models\BudgetPayment;
use App\Models\Conflict;
use App\Models\Setting;
use App\Models\VendorCredit;
use App\Services\BudgetInsights;
use App\Services\Documents\PaymentApplier;
use App\Services\Documents\ScheduleSync;
use App\Tenancy\CurrentWedding;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** The wedding budget: its total, the budget lines, payments, and the insights on them. */
class BudgetController extends Controller
{
    use ApiResponse;

    public function __construct(private BudgetInsights $insights, private ScheduleSync $schedule, private PaymentApplier $payments) {}

    public function index(): JsonResponse
    {
        $data = $this->insights->forCurrentWedding();
        // Each line's payment schedule (from its contract), with what's covered so far.
        $data['items']->load('contract.stages', 'vendorRecord.storefront');
        $data['items'] = $data['items']->map(fn (BudgetItem $item) => $item->makeHidden(['contract', 'vendorRecord'])->toArray() + [
            'schedule' => $this->schedule->present($item),
            'contract' => $item->contract?->only(['id', 'value', 'signed', 'event_date', 'document_id']),
            // Payment Level 1 (gated): this line's vendor can be paid by an M-Pesa prompt.
            'can_stk_push' => (bool) $item->vendorRecord?->storefront?->takesStkPush(),
        ]);

        return $this->successResponse($data + [
            'categories' => BudgetItem::CATEGORIES,
            'methods' => BudgetPayment::METHODS,
            'credits' => VendorCredit::whereNull('applied_at')->with('vendor:id,name')->latest('id')->get(),
            'conflicts' => Conflict::where('status', 'open')->whereNull('event_id')->latest('id')->get(),
            'stk_push' => \Okjt\Kit\Switches\Switches::on('mpesa'),
        ]);
    }

    /** Put money a vendor already holds towards a budget line. */
    public function applyCredit(Request $request, VendorCredit $vendorCredit): JsonResponse
    {
        if ($vendorCredit->applied_at) {
            return $this->errorResponse('This credit has already been used.', 422);
        }
        $validated = $request->validate([
            'budget_item_id' => ['required', 'integer', Rule::exists(BudgetItem::class, 'id')->where('wedding_id', CurrentWedding::id())],
        ]);
        $payment = $this->payments->applyCredit($vendorCredit, BudgetItem::findOrFail($validated['budget_item_id']), $request->user());

        return $this->successResponse($payment, 'Credit applied');
    }

    /** "I've seen this": hide a clash without changing anything. */
    public function dismissConflict(Conflict $conflict): JsonResponse
    {
        $conflict->update(['status' => 'dismissed']);

        return $this->successResponse($conflict, 'Dismissed');
    }

    /** The total budget (null clears it) and its currency. */
    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'total' => 'nullable|numeric|min:0|max:9999999999',
            'currency' => 'sometimes|string|size:3|alpha',
        ]);
        if (array_key_exists('total', $validated)) {
            Setting::updateOrCreate(['key' => 'budget_total'], ['value' => $validated['total'], 'group' => 'budget']);
        }
        if (isset($validated['currency'])) {
            Setting::updateOrCreate(['key' => 'budget_currency'], ['value' => strtoupper($validated['currency']), 'group' => 'budget']);
        }

        return $this->successResponse($this->insights->forCurrentWedding(), 'Budget saved');
    }

    public function storeItem(Request $request): JsonResponse
    {
        $item = BudgetItem::create($this->validateItem($request) + ['order' => (int) BudgetItem::max('order') + 1]);

        return $this->createdResponse($item->load('payments'));
    }

    public function updateItem(Request $request, BudgetItem $budgetItem): JsonResponse
    {
        $budgetItem->update($this->validateItem($request));

        return $this->successResponse($budgetItem->load('payments'));
    }

    public function destroyItem(BudgetItem $budgetItem): JsonResponse
    {
        $budgetItem->delete();

        return $this->deletedResponse('Budget item deleted');
    }

    public function storePayment(Request $request, BudgetItem $budgetItem): JsonResponse
    {
        $validated = $request->validate([
            'amount' => 'required|numeric|min:0.01|max:9999999999',
            'paid_on' => 'required|date',
            'method' => ['required', Rule::in(BudgetPayment::METHODS)],
            'reference' => 'nullable|string|max:100',
            'note' => 'nullable|string|max:255',
        ]);
        $payment = $budgetItem->payments()->create($validated);
        $this->payments->afterPayment($budgetItem, $request->user()->id);

        return $this->createdResponse($payment);
    }

    public function destroyPayment(Request $request, BudgetPayment $budgetPayment): JsonResponse
    {
        $item = $budgetPayment->item;
        $budgetPayment->delete();
        if ($item) {
            $this->payments->afterPayment($item, $request->user()->id);
        }

        return $this->deletedResponse('Payment removed');
    }

    private function validateItem(Request $request): array
    {
        return $request->validate([
            'name' => 'required|string|max:255',
            'category' => ['required', Rule::in(BudgetItem::CATEGORIES)],
            'vendor' => 'nullable|string|max:255',
            'vendor_phone' => 'nullable|string|max:50',
            'estimated' => 'required|numeric|min:0|max:9999999999',
            'actual' => 'nullable|numeric|min:0|max:9999999999',
            'due_date' => 'nullable|date',
            'notes' => 'nullable|string|max:2000',
        ]);
    }
}
