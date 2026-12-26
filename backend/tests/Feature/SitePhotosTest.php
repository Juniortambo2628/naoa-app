<?php

namespace Tests\Feature;

use App\Models\ConsoleAuditLog;
use App\Models\SiteMedia;
use App\Models\User;
use App\Tenancy\CurrentWedding;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/**
 * Pictures on Naoa's own public pages: staff upload and choose them in the
 * console; anyone can read which ones the site shows.
 */
class SitePhotosTest extends TestCase
{
    private User $staff;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
        $this->staff = CurrentWedding::run(null, fn () => User::factory()->create(['email' => 'staff@okjtech.co.ke']));
        $this->staff->forceFill(['is_superadmin' => true])->save();
    }

    private function console(): static
    {
        return $this->actingAs($this->staff, 'sanctum')->withHeader('X-Wedding', '');
    }

    private function upload(string $alt = 'Our couple at Lake Naivasha'): array
    {
        $file = UploadedFile::fake()->image('couple.jpg', 3000, 2000);

        return $this->console()->post('/api/console/site/media', ['image' => $file, 'alt' => $alt], ['Accept' => 'application/json'])
            ->assertCreated()->json('data');
    }

    public function test_only_naoa_staff_can_change_the_sites_pictures(): void
    {
        $owner = User::factory()->create();
        $this->actingAs($owner, 'sanctum')->withHeader('X-Wedding', '')
            ->putJson('/api/console/site/placements/homeHero', ['images' => ['couple-1']])->assertForbidden();
        $this->actingAs($owner, 'sanctum')->withHeader('X-Wedding', '')->getJson('/api/console/site/media')->assertForbidden();
    }

    public function test_an_upload_is_saved_large_and_small_as_webp(): void
    {
        $media = $this->upload();

        $this->assertSame('upload-'.SiteMedia::first()->id, $media['ref']);
        $this->assertSame([2000, 1333], [$media['width'], $media['height']]);
        $stored = SiteMedia::first();
        Storage::disk('public')->assertExists([$stored->path, $stored->small_path]);
        $small = getimagesizefromstring(Storage::disk('public')->get($stored->small_path));
        $this->assertSame([900, 600, 'image/webp'], [$small[0], $small[1], $small['mime']]);
        $this->assertSame('site.media_uploaded', ConsoleAuditLog::latest('id')->first()->action);
    }

    public function test_not_a_picture_is_refused(): void
    {
        $file = UploadedFile::fake()->create('notes.pdf', 20, 'application/pdf');
        $this->console()->post('/api/console/site/media', ['image' => $file], ['Accept' => 'application/json'])->assertUnprocessable();
    }

    public function test_the_public_site_reads_the_chosen_pictures(): void
    {
        $media = $this->upload();
        $this->console()->putJson('/api/console/site/placements/homeHero', ['images' => [$media['ref'], 'couple-2']])
            ->assertOk()->assertJsonPath('data.images', [$media['ref'], 'couple-2']);
        $this->app['auth']->forgetGuards();

        $this->withHeader('X-Wedding', '')->getJson('/api/site/photos')->assertOk()
            ->assertJsonPath('data.placements.homeHero', [$media['ref'], 'couple-2'])
            ->assertJsonPath("data.media.{$media['ref']}.alt", 'Our couple at Lake Naivasha');

        $log = ConsoleAuditLog::latest('id')->first();
        $this->assertSame(['site.photo_changed', 'site', 'homeHero'], [$log->action, $log->subject_type, $log->subject_label]);
    }

    public function test_a_place_can_go_back_to_its_default(): void
    {
        $this->console()->putJson('/api/console/site/placements/footer', ['images' => ['dance-2']])->assertOk();
        $this->console()->deleteJson('/api/console/site/placements/footer')->assertOk();

        $this->assertSame([], (array) $this->getJson('/api/site/photos')->json('data.placements'));
    }

    public function test_a_place_only_takes_pictures_that_exist(): void
    {
        $this->console()->putJson('/api/console/site/placements/footer', ['images' => ['upload-999']])->assertUnprocessable();
        $this->console()->putJson('/api/console/site/placements/footer', ['images' => []])->assertUnprocessable();
        $this->console()->putJson('/api/console/site/placements/footer', ['images' => ['../etc/passwd']])->assertUnprocessable();
    }

    public function test_a_picture_in_use_cannot_be_deleted(): void
    {
        $media = $this->upload();
        $id = (int) substr($media['ref'], 7);
        $this->console()->putJson('/api/console/site/placements/footer', ['images' => [$media['ref']]])->assertOk();

        $this->console()->deleteJson("/api/console/site/media/{$id}")->assertStatus(422);
        $this->console()->getJson('/api/console/site/media')->assertJsonPath('data.media.0.used_in', ['footer']);

        $this->console()->deleteJson('/api/console/site/placements/footer')->assertOk();
        $this->console()->deleteJson("/api/console/site/media/{$id}")->assertOk();
        $this->assertSame(0, SiteMedia::count());
        $this->assertSame([], Storage::disk('public')->allFiles('site-media'));
    }
}
