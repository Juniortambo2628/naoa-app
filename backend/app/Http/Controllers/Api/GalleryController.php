<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\PhotoRemovalRequested;
use App\Models\GalleryItem;
use App\Models\PhotoRemovalRequest;
use App\Tenancy\CurrentWedding;
use App\Traits\ApiResponse;
use App\Traits\NormalizesUrls;
use App\Traits\Reorderable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class GalleryController extends Controller
{
    use ApiResponse, NormalizesUrls, Reorderable;

    public function index()
    {
        $query = GalleryItem::orderBy('order')->orderBy('created_at', 'desc');

        // Hidden photos (children waiting for approval, take-down requests) are
        // for this wedding's team, not for everyone with a Naoa account.
        $wedding = CurrentWedding::get();
        $team = $wedding && auth('sanctum')->user()?->isMemberOf($wedding);
        $items = $team
            ? $query->withCount(['removalRequests as open_removal_requests' => fn ($q) => $q->where('status', PhotoRemovalRequest::OPEN)])->get()
            : $query->where('is_visible', true)->get()->makeHidden(GalleryItem::TEAM_ONLY);

        // Normalize URLs: ensure they work with the frontend proxy
        $items->transform(function ($item) {
            $item->image_url = $this->normalizeUrls($item->image_url);

            return $item;
        });

        return $this->successResponse($items);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'image_url' => 'required|string',
            'caption' => 'nullable|string',
            'order' => 'integer',
            'is_visible' => 'boolean',
        ]);

        $item = GalleryItem::create($data);

        return $this->createdResponse($item);
    }

    public function update(Request $request, GalleryItem $galleryItem)
    {
        $data = $request->validate([
            'image_url' => 'sometimes|string',
            'caption' => 'nullable|string',
            'order' => 'sometimes|integer',
            'is_visible' => 'sometimes|boolean',
            'object_position' => 'sometimes|string',
        ]);

        if (($data['is_visible'] ?? false) && ! $galleryItem->is_visible) {
            if ($galleryItem->removalRequests()->where('status', PhotoRemovalRequest::OPEN)->exists()) {
                return $this->errorResponse('Someone asked for this photo to be taken down. Settle their request first.', 422);
            }
            // Showing a photo that was waiting (it shows children) is approving it.
            if ($galleryItem->hidden_reason === GalleryItem::AWAITING_APPROVAL) {
                $data['approved_at'] = now();
            }
            $data['hidden_reason'] = null;
        }
        $galleryItem->update($data);

        return $this->successResponse($galleryItem);
    }

    public function destroy(GalleryItem $galleryItem)
    {
        // Deleting a photo someone asked to have removed settles their request.
        if ($galleryItem->removalRequests()->where('status', PhotoRemovalRequest::OPEN)->exists()) {
            $galleryItem->removeForGood(request()->user()->id);
        } else {
            $galleryItem->delete();
        }

        return $this->deletedResponse('Item deleted');
    }

    /**
     * Reorder gallery items
     */
    public function reorder(Request $request)
    {
        return $this->reorderItems(GalleryItem::class, $request, 'items');
    }

    /**
     * Guest photo upload
     */
    public function guestUpload(Request $request)
    {
        $request->validate([
            'image' => 'required|image|max:5120', // 5MB max
            'guest_name' => 'required|string|max:100',
            'caption' => 'nullable|string|max:255',
            // Plan §4.10: the uploader confirms everyone shown is happy for it to be shared.
            'consent' => 'accepted',
            'shows_children' => 'required|boolean',
        ], ['consent.accepted' => 'Please confirm the people in this photo are happy for it to be shared.']);
        $children = $request->boolean('shows_children');

        // Same place as MediaController: the shared storage disk, per wedding.
        $file = $request->file('image');
        $filename = time().'_'.Str::random(10).'.'.($file->guessExtension() ?: 'jpg');
        $url = '/storage/'.$file->storeAs(CurrentWedding::folder('guest-uploads'), $filename, 'public');

        // Create gallery item
        $item = GalleryItem::create([
            'image_url' => $url,
            'caption' => $request->caption,
            'uploaded_by' => $request->guest_name,
            'is_guest_upload' => true,
            // Photos showing children stay hidden until the couple approves them.
            'is_visible' => ! $children,
            'shows_children' => $children,
            'hidden_reason' => $children ? GalleryItem::AWAITING_APPROVAL : null,
            'consent_at' => now(),
            'order' => 999, // Guest uploads at end
        ]);

        return $this->createdResponse($item->makeHidden(array_diff(GalleryItem::TEAM_ONLY, ['uploaded_by'])), $children
            ? 'Thank you! Photos with children appear once the couple has approved them.'
            : 'Photo uploaded successfully!');
    }

    /** "Remove this photo of me / my child": hidden at once; the couple settles it within the deadline. */
    public function requestRemoval(Request $request, GalleryItem $galleryItem)
    {
        $data = $request->validate([
            'name' => 'required|string|max:120',
            'contact' => 'nullable|string|max:191',
            'relation' => ['required', Rule::in(['me', 'my_child'])],
            'reason' => 'nullable|string|max:1000',
        ]);
        // Only a photo people can see, or one already hidden by someone else's
        // request; never one the couple hid themselves.
        abort_unless($galleryItem->is_visible || $galleryItem->hidden_reason === GalleryItem::REMOVAL_REQUESTED, 404);
        $galleryItem->update(['is_visible' => false, 'hidden_reason' => GalleryItem::REMOVAL_REQUESTED]);
        $removal = $galleryItem->removalRequests()->create($data + ['due_at' => now()->addDays(config('naoa.retention.erasure_days'))]);

        $wedding = CurrentWedding::get();
        foreach ($wedding->members()->wherePivot('role', 'owner')->pluck('email')->filter() as $email) {
            try {
                Mail::to($email)->send(new PhotoRemovalRequested($wedding, $removal));
            } catch (\Throwable $e) {
                Log::warning('Photo removal email failed', ['request' => $removal->id, 'error' => $e->getMessage()]);
            }
        }

        return $this->createdResponse(['hidden' => true, 'due_at' => $removal->due_at->toDateString()], 'The photo is hidden while the couple looks at your request.');
    }

    public function removalRequests()
    {
        return $this->successResponse(PhotoRemovalRequest::with('photo:id,image_url,uploaded_by,caption')->latest('id')->get());
    }

    /** Remove the photo for good, or put it back (with a reason the person can be given). */
    public function resolveRemoval(Request $request, PhotoRemovalRequest $removal)
    {
        if ($removal->status !== PhotoRemovalRequest::OPEN) {
            return $this->errorResponse('This request has already been settled.', 422);
        }
        $data = $request->validate([
            'action' => ['required', Rule::in(['remove', 'keep'])],
            'outcome' => 'nullable|string|max:1000|required_if:action,keep',
        ]);
        $photo = $removal->photo;
        if ($data['action'] === 'remove') {
            $photo?->removeForGood($request->user()->id);
        }
        $removal->forceFill([
            'status' => $data['action'] === 'remove' ? PhotoRemovalRequest::REMOVED : PhotoRemovalRequest::KEPT,
            'resolved_at' => now(), 'resolved_by' => $request->user()->id, 'outcome' => $data['outcome'] ?? null,
        ])->save();
        // Back on the website once nobody else is asking about it.
        if ($data['action'] === 'keep' && $photo && ! $photo->removalRequests()->where('status', PhotoRemovalRequest::OPEN)->exists()) {
            $photo->update(['is_visible' => true, 'hidden_reason' => null]);
        }

        return $this->successResponse($removal->fresh('photo'));
    }
}
