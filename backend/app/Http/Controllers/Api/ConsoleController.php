<?php

namespace App\Http\Controllers\Api;

use App\Billing\Plans;
use App\Models\Account;
use App\Models\ConsoleAuditLog;
use App\Models\Payment;
use App\Models\Wedding;
use App\Services\WeddingEraser;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Okjt\Kit\Http\Controllers\ConsoleController as KitConsoleController;

/**
 * Naoa staff's console: the OKJT kit's (weddings, suspending, deleting, the
 * audit log), plus accounts, plans and payments. It sees counts, never a
 * wedding's content (guest names, messages, photos) — that stays
 * confidential to the wedding's own people.
 */
class ConsoleController extends KitConsoleController
{
    public function overview(): JsonResponse
    {
        $weddings = Wedding::query();

        return $this->successResponse([
            'accounts' => Account::count(),
            'accounts_by_type' => Account::query()->select('type', DB::raw('count(*) as n'))->groupBy('type')->pluck('n', 'type'),
            'weddings' => (clone $weddings)->count(),
            'weddings_by_status' => (clone $weddings)->select('status', DB::raw('count(*) as n'))->groupBy('status')->pluck('n', 'status'),
            'published' => (clone $weddings)->whereNotNull('published_at')->count(),
            'new_weddings_30d' => (clone $weddings)->where('created_at', '>=', now()->subDays(30))->count(),
            'paying_accounts' => Account::where('plan', '!=', config('naoa.billing.default_plan', 'free'))
                ->where(fn ($q) => $q->whereNull('plan_expires_at')->orWhere('plan_expires_at', '>', now()))->count(),
            'revenue' => Payment::where('status', Payment::STATUS_SUCCESS)
                ->select('currency', DB::raw('sum(amount) as total'))->groupBy('currency')->get()
                ->mapWithKeys(fn ($row) => [$row->currency => $row->total / 100]),
            'revenue_30d' => Payment::where('status', Payment::STATUS_SUCCESS)->where('paid_at', '>=', now()->subDays(30))
                ->select('currency', DB::raw('sum(amount) as total'))->groupBy('currency')->get()
                ->mapWithKeys(fn ($row) => [$row->currency => $row->total / 100]),
            'billing_enabled' => Plans::billingEnabled(),
        ]);
    }

    public function accounts(Request $request): JsonResponse
    {
        $search = trim((string) $request->query('search', ''));
        $page = Account::query()
            ->withCount('weddings')
            ->when($search !== '', fn ($q) => $q->where(fn ($q) => $q
                ->where('name', 'like', "%{$search}%")
                ->orWhereIn('id', DB::table('account_user')->join('users', 'users.id', '=', 'account_user.user_id')
                    ->where('users.email', 'like', "%{$search}%")->select('account_user.account_id'))))
            ->when($request->query('type'), fn ($q, $type) => $q->where('type', $type))
            ->latest('id')
            ->paginate(25);

        return $this->paged($page, fn (Account $a) => $this->accountRow($a));
    }

    public function account(Account $account): JsonResponse
    {
        $account->loadCount('weddings');

        return $this->successResponse($this->accountRow($account) + [
            'owners' => $account->members()->wherePivot('role', 'owner')->get(['users.id', 'users.name', 'users.email'])
                ->map(fn ($u) => ['id' => $u->id, 'name' => $u->name, 'email' => $u->email])->all(),
            'weddings' => $account->weddings()->orderBy('name')->get()->map(fn (Wedding $w) => $this->workspaceRow($w))->all(),
            'payments' => $account->payments()->latest('id')->limit(50)->get()->map->receipt()->all(),
        ]);
    }

    /** Give an account a plan by hand (a comp, a correction, a refund's reversal). */
    public function setPlan(Request $request, Account $account): JsonResponse
    {
        $validated = $request->validate([
            'plan' => ['required', Rule::in(array_keys(Plans::all()))],
            'expires_at' => 'nullable|date|after:now',
            'reason' => 'required|string|max:255',
        ]);
        $before = ['plan' => $account->plan, 'expires_at' => $account->plan_expires_at?->toISOString()];
        $account->forceFill(['plan' => $validated['plan'], 'plan_expires_at' => $validated['expires_at'] ?? null])->save();

        ConsoleAuditLog::record('account.plan_changed', $account, [
            'before' => $before,
            'after' => ['plan' => $account->plan, 'expires_at' => $account->plan_expires_at?->toISOString()],
            'reason' => $validated['reason'],
        ]);

        return $this->successResponse($this->accountRow($account->loadCount('weddings')), 'Plan updated');
    }

    public function payments(Request $request): JsonResponse
    {
        $page = Payment::query()->with('account:id,name')
            ->when($request->query('status'), fn ($q, $status) => $q->where('status', $status))
            ->latest('id')->paginate(25);

        return $this->paged($page, fn (Payment $p) => $p->receipt() + [
            'account' => $p->account ? ['id' => $p->account->id, 'name' => $p->account->name] : null,
        ]);
    }

    private function accountRow(Account $a): array
    {
        $plan = Plans::current($a);

        return [
            'id' => $a->id,
            'name' => $a->name,
            'type' => $a->type,
            'plan' => $a->plan,
            'current_plan' => $plan,
            'plan_expires_at' => $a->plan_expires_at?->toISOString(),
            'weddings_count' => $a->weddings_count,
            'owner_email' => $a->members()->wherePivot('role', 'owner')->orderBy('users.id')->value('users.email'),
            'created_at' => $a->created_at?->toISOString(),
        ];
    }

    protected function workspaceQuery(): Builder
    {
        return Wedding::query()->with('account:id,name,type');
    }

    protected function workspaceListRow(Model $w): array
    {
        return $this->workspaceRow($w) + [
            'account' => $w->account ? ['id' => $w->account->id, 'name' => $w->account->name, 'type' => $w->account->type] : null,
        ];
    }

    protected function deletedDetails(Model $w): array
    {
        return ['slug' => $w->slug, 'account_id' => $w->account_id];
    }

    protected function erase(Model $w): array
    {
        return app(WeddingEraser::class)->erase($w);
    }

    /** A wedding as the console sees it: its details and counts, nothing of its content. */
    protected function workspaceRow(Model $w): array
    {
        $count = fn (string $table, ?callable $where = null) => DB::table($table)->where('wedding_id', $w->id)
            ->when($where, $where)->count();

        return [
            'id' => $w->id,
            'name' => $w->name,
            'slug' => $w->slug,
            'status' => $w->status,
            'published' => $w->isPublished(),
            'event_date' => $w->event_date?->toDateString(),
            'created_at' => $w->created_at?->toISOString(),
            'counts' => [
                'guests' => $count('guests', fn ($q) => $q->whereNull('parent_guest_id')->whereNull('deleted_at')),
                'collaborators' => DB::table('wedding_user')->where('wedding_id', $w->id)->count(),
                'gallery_items' => $count('gallery_items'),
            ],
        ];
    }
}
