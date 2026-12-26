<?php

namespace App\Http\Controllers\Api;

use App\Billing\Limits;
use App\Http\Controllers\Controller;
use App\Models\Account;
use App\Models\User;
use App\Models\Wedding;
use App\Services\WeddingProvisioner;
use App\Tenancy\CurrentWedding;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Your weddings: the list after signing in, starting a new one (the
 * onboarding wizard), and the current wedding's own details and publishing.
 */
class WeddingController extends Controller
{
    use ApiResponse;

    /** Lowercase words joined by single hyphens, e.g. "amina-and-tom". */
    public const SLUG_PATTERN = '/^[a-z0-9]+(-[a-z0-9]+)*$/';

    public function index(Request $request): JsonResponse
    {
        return $this->successResponse(self::listFor($request->user()));
    }

    /** @return list<array<string, mixed>> */
    public static function listFor(User $user): array
    {
        return $user->weddings()->orderBy('event_date')->orderBy('name')->get()
            ->map(fn (Wedding $w) => $w->summary($w->pivot->role))->all();
    }

    /** Start a wedding in your account (a couple account holds one; a planner's, many). */
    public function store(Request $request, WeddingProvisioner $provisioner): JsonResponse
    {
        $validated = $request->validate([
            'partner_one' => 'required|string|max:60',
            'partner_two' => 'nullable|string|max:60',
            'event_date' => 'nullable|date|after_or_equal:today',
            'venue_name' => 'nullable|string|max:120',
            'venue_address' => 'nullable|string|max:255',
            'slug' => self::slugRules(),
            'event_type' => ['sometimes', Rule::in(Wedding::enabledEventTypes())],
        ]);
        $user = $request->user();

        $account = $user->accounts()->wherePivot('role', 'owner')->orderBy('accounts.id')->first()
            ?? $this->newAccount($user, Account::TYPE_COUPLE, $user->name);
        if ($account->type === Account::TYPE_COUPLE && $account->weddings()->exists()) {
            return $this->errorResponse('A couple’s account has one wedding. Planners can run many: sign up as a planner for that.', 422);
        }

        Limits::ensure('weddings', 1, $account);
        $wedding = $provisioner->create($user, $account, $validated);

        return $this->createdResponse($wedding->summary(User::ROLE_OWNER), 'Your wedding is ready');
    }

    /** For the wizard: is this web address free, and a suggestion from the names. */
    public function slug(Request $request): JsonResponse
    {
        $request->validate(['slug' => 'nullable|string|max:80', 'name' => 'nullable|string|max:130']);
        $slug = $request->filled('slug') ? (string) $request->input('slug') : null;
        $suggestion = Wedding::uniqueSlug($request->input('name') ?: ($slug ?? 'our-wedding'));

        $available = $slug !== null
            && preg_match(self::SLUG_PATTERN, $slug) === 1
            && strlen($slug) >= 3
            && ! in_array($slug, Wedding::RESERVED_SLUGS, true)
            && ! Wedding::where('slug', $slug)->exists();

        return $this->successResponse(['slug' => $slug, 'available' => $available, 'suggestion' => $suggestion]);
    }

    /** The current wedding, for the dashboard (any of its people). */
    public function current(): JsonResponse
    {
        $wedding = CurrentWedding::get();

        return $this->successResponse($wedding->summary(request()->user()->roleIn($wedding)) + [
            'published_at' => $wedding->published_at?->toISOString(),
        ]);
    }

    /** Owners rename the wedding, move its date, publish or unpublish its site. */
    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'sometimes|string|max:130',
            'event_date' => 'sometimes|nullable|date',
            'published' => 'sometimes|boolean',
        ]);
        $wedding = CurrentWedding::get();

        if (array_key_exists('published', $validated)) {
            $wedding->published_at = $validated['published'] ? ($wedding->published_at ?? now()) : null;
        }
        $wedding->fill(collect($validated)->only(['name', 'event_date'])->all())->save();

        $message = match (true) {
            ($validated['published'] ?? null) === true => 'Your wedding website is live',
            ($validated['published'] ?? null) === false => 'Your wedding website is hidden again',
            default => 'Wedding updated',
        };

        return $this->successResponse($wedding->summary(User::ROLE_OWNER), $message);
    }

    public static function slugRules(): array
    {
        return ['nullable', 'string', 'min:3', 'max:60', 'regex:'.self::SLUG_PATTERN, Rule::notIn(Wedding::RESERVED_SLUGS), 'unique:weddings,slug'];
    }

    public static function newAccount(User $user, string $type, string $name): Account
    {
        return DB::transaction(function () use ($user, $type, $name) {
            $account = Account::create(['name' => Str::limit($name, 120, ''), 'type' => $type]);
            $account->members()->attach($user->id, ['role' => 'owner']);

            return $account;
        });
    }
}
