<?php

namespace App\Http\Controllers\Api;

use App\Billing\Limits;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Tenancy\CurrentWedding;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/**
 * The people on the current wedding's dashboard. A Naoa sign-in can belong to
 * several weddings, so "removing" someone takes them off this wedding only,
 * and their sign-in (email, password) is theirs once another wedding uses it.
 */
class UserController extends Controller
{
    use ApiResponse;

    public function index(): JsonResponse
    {
        return $this->successResponse(CurrentWedding::get()->members()->orderBy('name')->get());
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email|max:255|unique:users,email',
            'password' => 'required|string|min:8',
            'role' => ['sometimes', Rule::in(User::ROLES)],
        ]);
        $role = $validated['role'] ?? User::ROLE_EDITOR;

        Limits::ensure('collaborators');
        $user = User::create(['role' => $role] + $validated);
        $user->setRoleIn(CurrentWedding::get(), $role);

        return $this->createdResponse($user);
    }

    public function update(Request $request, User $user): JsonResponse
    {
        $wedding = CurrentWedding::get();
        if (! $user->isMemberOf($wedding)) {
            return $this->notFoundResponse('User not found');
        }

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->id)],
            'password' => 'nullable|string|min:8',
            'role' => ['sometimes', Rule::in(User::ROLES)],
        ]);

        if (isset($validated['role']) && $validated['role'] !== User::ROLE_OWNER && $user->isOwner() && $wedding->ownerCount() <= 1) {
            return $this->errorResponse('At least one owner must remain', 422);
        }

        if (empty($validated['password'])) {
            unset($validated['password']);
        }

        $changesSignIn = isset($validated['password']) || $validated['email'] !== $user->email;
        if ($changesSignIn && ! $request->user()->is($user) && $this->inOtherWeddings($user)) {
            return $this->errorResponse("{$user->name} also works on other weddings, so only they can change their email or password.", 422);
        }

        if (isset($validated['role'])) {
            $user->setRoleIn($wedding, $validated['role']);
        }
        $user->update(collect($validated)->except('role')->all());

        return $this->successResponse($user);
    }

    public function destroy(Request $request, User $user): JsonResponse
    {
        $wedding = CurrentWedding::get();
        if (! $user->isMemberOf($wedding)) {
            return $this->notFoundResponse('User not found');
        }

        if ($request->user()->is($user)) {
            return $this->errorResponse('You cannot delete your own account', 422);
        }

        if ($user->isOwner() && $wedding->ownerCount() <= 1) {
            return $this->errorResponse('At least one owner must remain', 422);
        }

        if ($this->inOtherWeddings($user)) {
            DB::table('wedding_user')->where('wedding_id', $wedding->id)->where('user_id', $user->id)->delete();
            DB::table('admin_module_visits')->where('wedding_id', $wedding->id)->where('user_id', $user->id)->delete();

            return $this->deletedResponse("{$user->name} no longer has access to this wedding");
        }

        $user->tokens()->delete();
        $user->delete();

        return $this->deletedResponse('User deleted');
    }

    private function inOtherWeddings(User $user): bool
    {
        return DB::table('wedding_user')->where('user_id', $user->id)->where('wedding_id', '!=', CurrentWedding::id())->exists();
    }
}
