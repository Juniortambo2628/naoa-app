<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ConsoleAuditLog;
use App\Models\SiteMedia;
use App\Models\SitePhotoPlacement;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Pictures on Naoa's own public pages. Each place has a default picture in the
 * frontend; Naoa staff can swap in another built-in photo or one they upload,
 * from the console. The public site reads the swaps from index().
 */
class SitePhotosController extends Controller
{
    use ApiResponse;

    /** A place on the site ("homeHero", "tradition-luo", "group-guests-card"…). */
    private const KEY = '/^[A-Za-z0-9_-]{1,64}$/';

    /** A picture: a built-in photo key ("couple-2", "tradition-luo-1") or an upload ("upload-12"). */
    private const REF = '/^[A-Za-z0-9_-]{1,64}$/';

    private const LARGE = 2000;

    private const SMALL = 900;

    /** What the public site needs: every swapped place and the uploads they use. */
    public function index(): JsonResponse
    {
        $placements = SitePhotoPlacement::query()->pluck('images', 'key');
        $uploadIds = $placements->flatten()->filter(fn ($ref) => str_starts_with($ref, 'upload-'))->map(fn ($ref) => (int) substr($ref, 7))->unique();

        return $this->successResponse([
            'placements' => (object) $placements->all(),
            'media' => (object) SiteMedia::whereIn('id', $uploadIds)->get()->mapWithKeys(fn (SiteMedia $m) => [$m->ref() => $m->toPublic()])->all(),
        ])->header('Cache-Control', 'public, max-age=60');
    }

    /** Console: every upload, newest first, with where each is used. */
    public function media(): JsonResponse
    {
        $placements = SitePhotoPlacement::query()->pluck('images', 'key');

        return $this->successResponse([
            'media' => SiteMedia::latest('id')->get()->map(fn (SiteMedia $m) => $m->toPublic() + [
                'used_in' => $placements->filter(fn ($images) => in_array($m->ref(), $images, true))->keys()->values()->all(),
                'uploaded_at' => $m->created_at?->toISOString(),
            ])->all(),
            'placements' => (object) $placements->all(),
        ]);
    }

    /** Console: upload a picture; it's saved as a 2000 px and a 900 px WebP. */
    public function upload(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'image' => ['required', 'file', 'mimes:jpg,jpeg,png,webp', 'max:15360'],
            'alt' => ['nullable', 'string', 'max:200'],
        ]);

        [$large, $small, $width, $height] = $this->resize($validated['image']);
        $name = 'site-media/'.Str::uuid();
        Storage::disk('public')->put("{$name}.webp", $large);
        Storage::disk('public')->put("{$name}-sm.webp", $small);

        $media = SiteMedia::create([
            'path' => "{$name}.webp",
            'small_path' => "{$name}-sm.webp",
            'alt' => trim((string) ($validated['alt'] ?? '')),
            'width' => $width,
            'height' => $height,
            'uploaded_by' => $request->user()?->id,
        ]);
        ConsoleAuditLog::recordSite('site.media_uploaded', $media->alt ?: $media->ref(), ['ref' => $media->ref()]);

        return $this->createdResponse($media->toPublic() + ['used_in' => [], 'uploaded_at' => $media->created_at?->toISOString()]);
    }

    /** Console: describe an upload for screen readers. */
    public function updateMedia(Request $request, SiteMedia $media): JsonResponse
    {
        $validated = $request->validate(['alt' => ['present', 'nullable', 'string', 'max:200']]);
        $media->update(['alt' => trim((string) $validated['alt'])]);

        return $this->successResponse($media->toPublic());
    }

    /** Console: delete an upload no place still uses. */
    public function destroyMedia(SiteMedia $media): JsonResponse
    {
        $usedIn = SitePhotoPlacement::query()->get()->filter(fn ($p) => in_array($media->ref(), $p->images, true))->pluck('key');
        if ($usedIn->isNotEmpty()) {
            return $this->errorResponse('This picture is still in use: '.$usedIn->implode(', ').'. Swap it out first.', 422);
        }
        Storage::disk('public')->delete([$media->path, $media->small_path]);
        ConsoleAuditLog::recordSite('site.media_deleted', $media->alt ?: $media->ref(), ['ref' => $media->ref()]);
        $media->delete();

        return $this->deletedResponse();
    }

    /** Console: choose the pictures for one place (several cross-fade, in order). */
    public function setPlacement(Request $request, string $key): JsonResponse
    {
        abort_unless(preg_match(self::KEY, $key), 404);
        $validated = $request->validate([
            'images' => ['required', 'array', 'min:1', 'max:8'],
            'images.*' => ['required', 'string', 'distinct', 'regex:'.self::REF],
        ]);
        $uploads = collect($validated['images'])->filter(fn ($ref) => str_starts_with($ref, 'upload-'));
        $missing = $uploads->reject(fn ($ref) => SiteMedia::whereKey((int) substr($ref, 7))->exists());
        if ($missing->isNotEmpty()) {
            throw ValidationException::withMessages(['images' => 'That uploaded picture no longer exists.']);
        }

        $placement = SitePhotoPlacement::firstOrNew(['key' => $key]);
        $before = $placement->images;
        $placement->fill(['images' => array_values($validated['images']), 'updated_by' => $request->user()?->id])->save();
        ConsoleAuditLog::recordSite('site.photo_changed', $key, ['before' => $before, 'after' => $placement->images]);

        return $this->successResponse(['key' => $key, 'images' => $placement->images]);
    }

    /** Console: put a place back to its default picture. */
    public function resetPlacement(string $key): JsonResponse
    {
        $placement = SitePhotoPlacement::where('key', $key)->first();
        if ($placement) {
            ConsoleAuditLog::recordSite('site.photo_reset', $key, ['before' => $placement->images]);
            $placement->delete();
        }

        return $this->successResponse(['key' => $key, 'images' => null]);
    }

    /** @return array{0: string, 1: string, 2: int, 3: int} large and small WebP bytes, and the large size */
    private function resize(UploadedFile $file): array
    {
        $source = @imagecreatefromstring((string) file_get_contents($file->getRealPath()));
        if (! $source) {
            throw ValidationException::withMessages(['image' => 'That file couldn’t be read as a picture.']);
        }
        // Phone photos are often stored sideways with an orientation flag; turn them upright.
        $orientation = function_exists('exif_read_data') ? (@exif_read_data($file->getRealPath())['Orientation'] ?? 1) : 1;
        $turn = [3 => 180, 6 => -90, 8 => 90][$orientation] ?? 0;
        if ($turn) {
            $source = imagerotate($source, $turn, 0);
        }
        $encode = function (int $longest) use ($source): array {
            [$w, $h] = [imagesx($source), imagesy($source)];
            $scale = min(1, $longest / max($w, $h));
            $image = imagescale($source, max(1, (int) round($w * $scale)), max(1, (int) round($h * $scale)), IMG_BICUBIC);
            ob_start();
            imagewebp($image, null, 78);
            $bytes = (string) ob_get_clean();

            return [$bytes, imagesx($image), imagesy($image)];
        };
        [$large, $width, $height] = $encode(self::LARGE);
        [$small] = $encode(self::SMALL);

        return [$large, $small, $width, $height];
    }
}
