<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Storefront;
use App\Services\Storefronts\StorefrontPresenter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * The public directory of vendors and venues, and each storefront's page.
 * Only published storefronts are listed.
 */
class StorefrontController extends Controller
{
    public function __construct(private StorefrontPresenter $present) {}

    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'category' => 'nullable|string|max:30',
            'county' => 'nullable|string|max:60',
            'q' => 'nullable|string|max:80',
            'venues' => 'nullable|boolean',
            'guests' => 'nullable|integer|min:1|max:100000',
            'etims' => 'nullable|boolean',
        ]);

        $list = Storefront::where('status', Storefront::STATUS_PUBLISHED)
            ->with('services', 'photos', 'spaces', 'verifications')
            ->when($filters['category'] ?? null, fn ($q, $c) => $q->whereHas('services', fn ($s) => $s->where('category', $c)))
            ->when($filters['county'] ?? null, fn ($q, $c) => $q->where('county', $c))
            ->when($request->boolean('venues'), fn ($q) => $q->where('is_venue', true))
            ->when($request->boolean('etims'), fn ($q) => $q->whereIn('etims', ['self_declared', 'checked']))
            ->when($filters['q'] ?? null, fn ($q, $term) => $q->where(fn ($w) => $w
                ->where('trading_name', 'like', "%{$term}%")->orWhere('legal_name', 'like', "%{$term}%")
                ->orWhere('town', 'like', "%{$term}%")->orWhere('description', 'like', "%{$term}%")))
            ->orderByDesc('published_at')
            ->limit(200)
            ->get();

        if ($guests = $filters['guests'] ?? null) {
            $list = $list->filter(fn (Storefront $s) => ! $s->is_venue || $s->spaces->contains(fn ($sp) => $sp->maxCapacity() >= $guests));
        }

        return response()->json([
            'data' => $list->map(fn ($s) => $this->present->card($s))->values(),
            'categories' => Storefront::CATEGORIES,
        ]);
    }

    public function show(string $slug): JsonResponse
    {
        $s = Storefront::where('slug', $slug)->where('status', Storefront::STATUS_PUBLISHED)->firstOrFail();

        return response()->json(['data' => $this->present->page($s)]);
    }
}
