<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\BudgetItem;
use App\Models\Guest;
use App\Models\User;
use App\Models\Vendor;
use App\Models\WeddingRole;
use App\Services\Plan\PlanSuggestions;
use App\Tenancy\CurrentWedding;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * The Wedding Team page: who does what (built from wedding_roles on guests),
 * and the key-persons sheet made from it plus the vendors' contacts. Phone
 * numbers are shown to the couple and planners, not to viewers.
 */
class WeddingTeamController extends Controller
{
    use ApiResponse;

    public function __construct(private PlanSuggestions $suggestions) {}

    public function index(Request $request): JsonResponse
    {
        $phones = $request->user()->roleIn(CurrentWedding::get()) !== User::ROLE_VIEWER;
        $roles = WeddingRole::with(['guest:id,name,phone,group', 'event:id,name'])->get()
            ->sortBy(fn (WeddingRole $r) => [array_search($r->role, array_keys(WeddingRole::ROLES)), $r->side ?? '', $r->order, $r->id])
            ->values();

        return $this->successResponse([
            'roles' => $roles->map(fn (WeddingRole $r) => $this->present($r, $phones))->values(),
            'key_persons' => $this->keyPersons($roles, $phones),
            'role_types' => collect(WeddingRole::ROLES)->map(fn ($r, $key) => $r + ['key_name' => $key])->values(),
            'groups' => WeddingRole::GROUPS,
            'can_see_phones' => $phones,
        ]);
    }

    /** Add one or more guests (or a whole guest group) to the team in one role. */
    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request, true);
        $guestIds = collect($data['guest_ids'] ?? []);
        if (! empty($data['group'])) {
            $guestIds = $guestIds->merge(Guest::where('group', Guest::normalizeGroup($data['group']))->pluck('id'));
        }
        if ($guestIds->isEmpty()) {
            return $this->errorResponse('Choose who to add.', 422);
        }

        $order = (int) WeddingRole::max('order');
        $added = 0;
        foreach ($guestIds->unique() as $guestId) {
            $exists = WeddingRole::where('guest_id', $guestId)->where('role', $data['role'])
                ->where('event_id', $data['event_id'] ?? null)->where('title', $data['title'] ?? null)->exists();
            if ($exists) {
                continue;
            }
            WeddingRole::create(['guest_id' => $guestId, 'order' => ++$order] + collect($data)->only(['role', 'side', 'title', 'event_id', 'notes'])->all());
            $added++;
        }
        $this->suggestions->refresh();

        return $this->createdResponse(['added' => $added], $added ? ($added === 1 ? 'Added to the team' : "{$added} people added to the team") : 'They’re already on the team in that role');
    }

    public function update(Request $request, WeddingRole $role): JsonResponse
    {
        $role->update($this->validated($request, false));
        $this->suggestions->refresh();

        return $this->successResponse($this->present($role->load(['guest', 'event']), true), 'Saved');
    }

    public function destroy(WeddingRole $role): JsonResponse
    {
        $role->delete();

        return $this->deletedResponse('Removed from the team');
    }

    private function validated(Request $request, bool $creating): array
    {
        $wedding = CurrentWedding::id();

        return $request->validate([
            'guest_ids' => [$creating ? 'nullable' : 'prohibited', 'array', 'max:200'],
            'guest_ids.*' => ['integer', Rule::exists('guests', 'id')->where('wedding_id', $wedding)->whereNull('deleted_at')],
            'group' => [$creating ? 'nullable' : 'prohibited', 'string', 'max:80'],
            'role' => [$creating ? 'required' : 'sometimes', Rule::in(array_keys(WeddingRole::ROLES))],
            'side' => ['nullable', Rule::in(WeddingRole::SIDES)],
            'title' => [Rule::requiredIf(fn () => $request->input('role') === 'custom'), 'nullable', 'string', 'max:80'],
            'event_id' => ['nullable', 'integer', Rule::exists('events', 'id')->where('wedding_id', $wedding)],
            'notes' => 'nullable|string|max:1000',
        ]);
    }

    private function present(WeddingRole $r, bool $phones): array
    {
        return [
            'id' => $r->id, 'role' => $r->role, 'label' => $r->label, 'side' => $r->side, 'title' => $r->title,
            'notes' => $r->notes, 'group' => WeddingRole::ROLES[$r->role]['group'] ?? 'day', 'key' => $r->isKey(),
            'event' => $r->event ? ['id' => $r->event->id, 'name' => $r->event->name] : null,
            'guest' => $r->guest ? ['id' => $r->guest->id, 'name' => $r->guest->name, 'phone' => $phones ? $r->guest->phone : null] : null,
        ];
    }

    /**
     * The key-persons sheet (replaces the hand-made "important pointers"):
     * the bridal party leads, key roles in role order, then each vendor
     * with a phone number and what they're booked for.
     */
    private function keyPersons($roles, bool $phones): array
    {
        $people = $roles->filter(fn (WeddingRole $r) => $r->guest && ($r->isKey() || ($r->role === 'bridal_party' && preg_match('/(maid|matron) of honou?r|best (wo)?man/i', (string) $r->title))))
            ->map(fn (WeddingRole $r) => [
                'label' => $r->label.($r->role === 'bridal_party' && $r->side ? ($r->side === 'bride' ? ' (bride’s side)' : ' (groom’s side)') : ''),
                'name' => $r->guest->name, 'phone' => $phones ? $r->guest->phone : null,
                'event' => $r->event?->name, 'source' => 'team',
            ])->values()->all();

        $vendors = Vendor::with('budgetItems:id,vendor_id,category')->get()
            ->filter(fn (Vendor $v) => $v->phone || $v->budgetItems->isNotEmpty())
            ->map(fn (Vendor $v) => [
                'label' => $v->budgetItems->pluck('category')->unique()->map(fn ($c) => BudgetItem::LABELS[$c] ?? 'Vendor')->implode(', ') ?: 'Vendor',
                'name' => $v->name, 'phone' => $phones ? $v->phone : null, 'event' => null, 'source' => 'vendor',
            ])->sortBy('label')->values()->all();

        return [...$people, ...$vendors];
    }
}
