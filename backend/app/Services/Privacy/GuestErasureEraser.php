<?php

namespace App\Services\Privacy;

use Okjt\Kit\Privacy\Eraser;
use Okjt\Kit\Privacy\ErasureRequest;

/**
 * What a request to delete someone's data removes in Naoa (the OKJT kit's
 * Eraser): their guest row (subject_id, when one was matched, plus any with
 * their email) anonymised, and anything else carrying their name or email,
 * through GuestEraser.
 */
class GuestErasureEraser implements Eraser
{
    public function __construct(private GuestEraser $eraser) {}

    public function erase(ErasureRequest $request): ?string
    {
        $guestId = $request->subject_id !== null && $request->subject_id !== '' ? (int) $request->subject_id : null;
        $this->eraser->erasePerson((int) $request->workspace_id, $guestId, $request->name, $request->email);

        return $guestId ? 'Their guest details were deleted' : 'Anything carrying their name or email was deleted';
    }
}
