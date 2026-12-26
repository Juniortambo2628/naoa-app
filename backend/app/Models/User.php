<?php

namespace App\Models;

use App\Notifications\VerifyEmailAddress;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\DB;
use Laravel\Passkeys\Contracts\PasskeyUser;
use Laravel\Passkeys\PasskeyAuthenticatable;
use Laravel\Sanctum\HasApiTokens;
use Okjt\Kit\Accounts\HasAccounts;
use Okjt\Kit\Workspace\HasWorkspaceRoles;

class User extends Authenticatable implements MustVerifyEmail, PasskeyUser
{
    // HasWorkspaceRoles (OKJT kit): `role` in the current wedding, roleIn(),
    // setRoleIn(), isMemberOf(), isOwner(), from wedding_user.
    /** @use HasFactory<\Database\Factories\UserFactory> */
    use HasAccounts, HasApiTokens, HasFactory, HasWorkspaceRoles, Notifiable, PasskeyAuthenticatable;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    public const ROLE_OWNER = 'owner';

    public const ROLE_EDITOR = 'editor';

    public const ROLE_VIEWER = 'viewer';

    public const ROLES = [self::ROLE_OWNER, self::ROLE_EDITOR, self::ROLE_VIEWER];

    protected $fillable = [
        'name',
        'email',
        'role',
        'password',
        'two_factor_secret',
        'two_factor_confirmed_at',
        'two_factor_recovery_codes',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
        'two_factor_secret',
        'two_factor_recovery_codes',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'two_factor_confirmed_at' => 'datetime',
            'last_active_at' => 'datetime',
            'invite_accepted_at' => 'datetime',
            'is_superadmin' => 'boolean',
        ];
    }

    /** Weddings this person can open, with their role in each. */
    public function weddings(): BelongsToMany
    {
        return $this->belongsToMany(Wedding::class, 'wedding_user')->withPivot('role')->withTimestamps();
    }

    /** Accounts (couples / planning businesses) this person belongs to. */
    /**
     * Who you are, as every sign-in (login, 2FA, sign-up, accepting an
     * invite) and /api/user return it, so the app knows the same things
     * whichever way you came in.
     */
    public function signedInPayload(): array
    {
        $account = $this->accounts()->orderBy('accounts.id')->first();

        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'role' => $this->role,
            'is_superadmin' => (bool) $this->is_superadmin,
            'account' => $account ? ['id' => $account->id, 'name' => $account->name, 'type' => $account->type] : null,
            'storefront' => \App\Http\Controllers\Api\AuthController::storefrontSummary($this),
        ];
    }

    /**
     * Determine if the user has two-factor authentication enabled.
     */
    /**
     * What database cascades would do: the collaboration tables reference
     * users with plain columns (see the 2026_10_15 migration), so tidy up here.
     */
    protected static function booted(): void
    {
        static::deleting(function (User $user) {
            DB::table('revisions')->where('user_id', $user->id)->update(['user_id' => null]);
            DB::table('admin_module_visits')->where('user_id', $user->id)->delete();
            DB::table('wedding_user')->where('user_id', $user->id)->delete();
            DB::table('account_user')->where('user_id', $user->id)->delete();
            DB::table('users')->where('invited_by', $user->id)->update(['invited_by' => null]);
            // Their contributions stay for readers, without their name; their votes and flags still count.
            DB::table('contributions')->where('user_id', $user->id)->update(['user_id' => null, 'display_name' => null]);
            DB::table('contribution_votes')->where('user_id', $user->id)->update(['user_id' => null]);
            DB::table('contribution_flags')->where('user_id', $user->id)->update(['user_id' => null]);
        });
    }

    public function is2faEnabled(): bool
    {
        return ! is_null($this->two_factor_confirmed_at);
    }

    public function sendEmailVerificationNotification(): void
    {
        $this->notify(new VerifyEmailAddress);
    }
}
