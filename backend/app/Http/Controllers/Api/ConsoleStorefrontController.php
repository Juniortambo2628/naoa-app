<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Storefront;
use App\Models\StorefrontVerification;
use App\Services\Storefronts\StorefrontPresenter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Naoa staff's side of storefronts: the CR12s waiting to be checked, checking
 * one recent eTIMS invoice, and pausing a storefront (a takedown). Each check
 * is stored with who did it and when, which is what the badges quote.
 */
class ConsoleStorefrontController extends Controller
{
    public function __construct(private StorefrontPresenter $present) {}

    public function index(Request $request): JsonResponse
    {
        $list = Storefront::with('services', 'photos', 'spaces', 'verifications', 'account')
            ->when($request->query('status'), fn ($q, $s) => $q->where('status', $s))
            ->when($request->query('stk'), fn ($q, $status) => $q->where('stk_status', $status))
            ->when($request->boolean('needs_review'), fn ($q) => $q->whereHas('verifications', fn ($v) => $v->where('check', 'brs_cr12')->where('status', StorefrontVerification::PENDING)))
            ->latest('id')->limit(200)->get();

        return response()->json(['data' => $list->map(fn (Storefront $s) => $this->present->owner($s) + ['account' => $s->account?->only('id', 'name')])->values()]);
    }

    public function cr12(Storefront $storefront): StreamedResponse
    {
        $pending = $storefront->verifications()->where('check', 'brs_cr12')->whereNotNull('document_path')->firstOrFail();

        return Storage::disk('local')->download($pending->document_path);
    }

    public function review(Request $request, Storefront $storefront): JsonResponse
    {
        $data = $request->validate([
            'check' => ['required', Rule::in(['brs_cr12', 'etims'])],
            'status' => ['required', Rule::in([StorefrontVerification::PASSED, StorefrontVerification::FAILED])],
            'detail' => 'nullable|string|max:191',
        ]);

        if ($data['check'] === 'etims') {
            $storefront->update($data['status'] === StorefrontVerification::PASSED
                ? ['etims' => 'checked', 'etims_checked_at' => now()]
                : ['etims' => 'none', 'etims_checked_at' => null]);
        } else {
            $latest = $storefront->verifications()->where('check', 'brs_cr12')->first();
            $storefront->verifications()->create([
                'check' => 'brs_cr12', 'status' => $data['status'], 'value' => $storefront->brs_number,
                'detail' => $data['detail'] ?? null, 'document_path' => $latest?->document_path,
                'checked_at' => now(), 'checked_by' => $request->user()->id,
            ]);
        }

        return response()->json(['data' => $this->present->owner($storefront->fresh())]);
    }

    public function suspend(Request $request, Storefront $storefront): JsonResponse
    {
        $request->validate(['suspended' => 'required|boolean']);
        $storefront->update(['status' => $request->boolean('suspended') ? Storefront::STATUS_SUSPENDED : Storefront::STATUS_DRAFT]);

        return response()->json(['data' => $this->present->owner($storefront->fresh())]);
    }
}
