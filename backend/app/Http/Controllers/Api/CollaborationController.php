<?php

namespace App\Http\Controllers\Api;

use App\Billing\Limits;
use App\Mail\CollaboratorInvitation;
use App\Support\WeddingInfo;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Mail;
use Okjt\Kit\Http\Controllers\CollaborationController as KitCollaborationController;

/**
 * Working together on one wedding (the current one, see ResolveWedding):
 * presence and "new changes" badges, inviting collaborators, changing their
 * role, and accepting an invitation. The OKJT kit's controller, with Naoa's
 * plan limit, invitation email, links and sign-in answer.
 */
class CollaborationController extends KitCollaborationController
{
    protected function ensureRoomForAnother(): void
    {
        Limits::ensure('collaborators');
    }

    protected function signInLink(): string
    {
        return WeddingInfo::siteUrl().'/admin';
    }

    protected function acceptLink(string $email, string $token): string
    {
        return WeddingInfo::siteUrl().'/admin/accept-invite?'.http_build_query(['email' => $email, 'token' => $token]);
    }

    protected function sendInvitation(Model $invitee, Model $inviter, string $link, ?string $message): void
    {
        Mail::to($invitee->email)->send(new CollaboratorInvitation($invitee, $inviter, $link, $message));
    }

    protected function acceptedPayload(Model $user): array
    {
        return [
            'token' => $user->createToken(config('okjt.collaboration.token_name'))->plainTextToken,
            'user' => $user->signedInPayload(),
            'weddings' => WeddingController::listFor($user),
        ];
    }
}
