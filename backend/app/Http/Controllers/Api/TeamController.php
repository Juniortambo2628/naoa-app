<?php

namespace App\Http\Controllers\Api;

use App\Billing\Limits;
use App\Mail\CollaboratorInvitation;
use App\Models\Account;
use App\Tenancy\CurrentWedding;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Okjt\Kit\Http\Controllers\TeamController as KitTeamController;

/**
 * A planning business's team: the OKJT kit's. Staff work on all its weddings
 * (new ones too) or on chosen ones, with one role across them, within each
 * wedding's collaborator limit. Only planner accounts have a team (couples
 * invite helpers per wedding instead).
 */
class TeamController extends KitTeamController
{
    /** Your planner account, if you own one. */
    protected function teamAccount(Request $request): ?Model
    {
        return $request->user()->accounts()->wherePivot('role', 'owner')->where('type', Account::TYPE_PLANNER)->orderBy('accounts.id')->first();
    }

    protected function ensureRoomFor(Model $account, Model $wedding): void
    {
        CurrentWedding::run($wedding, fn () => Limits::ensure('collaborators', 1, $account));
    }

    protected function sendInvitation(Model $person, Model $inviter, string $link, Model $account): void
    {
        Mail::to($person->email)->send(new CollaboratorInvitation($person, $inviter, $link, "You've been added to {$account->name}'s team on Naoa."));
    }
}
