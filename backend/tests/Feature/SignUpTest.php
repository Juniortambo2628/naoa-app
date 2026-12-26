<?php

namespace Tests\Feature;

use App\Models\Account;
use App\Models\PageContent;
use App\Models\Revision;
use App\Models\Setting;
use App\Models\User;
use App\Models\Wedding;
use App\Tenancy\CurrentWedding;
use Tests\TestCase;

/**
 * The Phase 2 gate: a new couple signs up, creates their wedding and
 * publishes its guest site — and nobody sees it before they do.
 */
class SignUpTest extends TestCase
{
    private function signUp(array $overrides = []): array
    {
        // Earlier requests in a test may have left X-Wedding empty; pin it back.
        $data = $this->withHeader('X-Wedding', $this->wedding->slug)
            ->postJson('/api/register', $overrides + [
                'name' => 'Amina Odhiambo',
                'email' => 'amina@example.com',
                'password' => 'a-good-password',
                'password_confirmation' => 'a-good-password',
                'account_type' => 'couple',
                'accept_terms' => true,
            ])->assertCreated()->json('data');

        // Finish the enforced email verification, as the emailed link would.
        $user = User::where('email', $data['email'])->sole();
        $verified = $this->withHeader('X-Wedding', $this->wedding->slug)
            ->postJson('/api/email/verify', $this->verificationLinkParts($user))->assertOk()->json('data');

        return $data + [
            'token' => $verified['token'],
            'user' => $verified['user'],
            'weddings' => $verified['weddings'] ?? [],
        ];
    }

    /** Requests as whoever holds $token (null: signed out); guards forget the last request's user. */
    private function as(?string $token): static
    {
        $this->app['auth']->forgetGuards();

        return $this->withHeader('Authorization', $token ? "Bearer {$token}" : '');
    }

    public function test_a_couple_signs_up_creates_their_wedding_and_publishes_it(): void
    {
        $signedUp = $this->signUp();
        $this->assertSame('couple', $signedUp['account']['type']);
        $this->assertSame([], $signedUp['weddings']);

        $wedding = $this->as($signedUp['token'])->withHeader('X-Wedding', '')->postJson('/api/weddings', [
            'partner_one' => 'Amina',
            'partner_two' => 'Tom',
            'event_date' => now()->addMonths(8)->toDateString(),
            'venue_name' => 'Karura Forest',
            'slug' => 'amina-and-tom',
        ])->assertCreated()->json('data');

        $this->assertSame('Amina & Tom', $wedding['name']);
        $this->assertSame('owner', $wedding['role']);
        $this->assertFalse($wedding['published']);

        // Ready to use: details in Settings, every guest-site section present.
        $model = Wedding::where('slug', 'amina-and-tom')->sole();
        CurrentWedding::run($model, function () {
            $this->assertSame('Amina', Setting::getValue('bride_name'));
            $this->assertSame('Karura Forest', Setting::getValue('venue_name'));
            $this->assertTrue(PageContent::where('section_key', 'rsvp')->value('is_visible'));
            $this->assertSame(14, PageContent::count());
            // The wedding day is its first event, which every guest is invited to.
            $this->assertSame('Karura Forest', \App\Models\Event::where('is_main', true)->sole()->venue);
            $this->assertSame(0, Revision::count());
        });

        // Not published: guests can't see it, its owner can preview it.
        $this->as(null)->withHeader('X-Wedding', 'amina-and-tom')
            ->getJson('/api/public/settings')->assertNotFound()->assertJsonPath('reason', 'unpublished');
        $this->as($signedUp['token'])->withHeader('X-Wedding', 'amina-and-tom')
            ->getJson('/api/public/settings')->assertOk()->assertJsonPath('data.bride_name', 'Amina')
            // Its site starts in English and Kiswahili (Settings › Languages).
            ->assertJsonPath('data.site_languages', ['en', 'sw']);

        $this->as($signedUp['token'])->withHeader('X-Wedding', 'amina-and-tom')
            ->patchJson('/api/wedding', ['published' => true])->assertOk()->assertJsonPath('data.published', true);

        $this->as(null)->withHeader('X-Wedding', 'amina-and-tom')
            ->getJson('/api/public/settings')->assertOk()->assertJsonPath('data.groom_name', 'Tom');
    }

    public function test_a_couple_account_holds_one_wedding_and_a_planner_many(): void
    {
        $couple = $this->signUp();
        $this->as($couple['token'])->withHeader('X-Wedding', '')->postJson('/api/weddings', ['partner_one' => 'Amina'])->assertCreated();
        $this->as($couple['token'])->withHeader('X-Wedding', '')->postJson('/api/weddings', ['partner_one' => 'Again'])
            ->assertUnprocessable();

        $planner = $this->signUp(['email' => 'zawadi@events.example', 'account_type' => 'planner', 'business_name' => 'Zawadi Events']);
        $this->assertSame('Zawadi Events', $planner['account']['name']);
        foreach (['Wanjiru & Ben', 'Lulu & Sam'] as $names) {
            [$one, $two] = explode(' & ', $names);
            $this->as($planner['token'])->withHeader('X-Wedding', '')
                ->postJson('/api/weddings', ['partner_one' => $one, 'partner_two' => $two])->assertCreated();
        }
        $this->assertSame(2, Account::where('name', 'Zawadi Events')->sole()->weddings()->count());

        $this->as($planner['token'])->withHeader('X-Wedding', '')
            ->getJson('/api/weddings')->assertOk()->assertJsonCount(2, 'data');
    }

    public function test_sign_up_needs_terms_a_unique_email_and_a_planners_business_name(): void
    {
        User::factory()->create(['email' => 'taken@example.com']);
        $base = ['name' => 'X', 'password' => 'a-good-password', 'password_confirmation' => 'a-good-password', 'account_type' => 'couple', 'accept_terms' => true];

        $this->withHeader('X-Wedding', '')->postJson('/api/register', ['email' => 'taken@example.com'] + $base)
            ->assertUnprocessable()->assertJsonValidationErrors('email');
        $this->withHeader('X-Wedding', '')->postJson('/api/register', ['email' => 'new@example.com', 'accept_terms' => false] + $base)
            ->assertUnprocessable()->assertJsonValidationErrors('accept_terms');
        $this->withHeader('X-Wedding', '')->postJson('/api/register', ['email' => 'p@example.com', 'account_type' => 'planner'] + $base)
            ->assertUnprocessable()->assertJsonValidationErrors('business_name');
    }

    public function test_web_addresses_are_checked_and_suggested(): void
    {
        $user = User::factory()->create();

        $check = fn (array $query) => $this->actingAs($user, 'sanctum')->withHeader('X-Wedding', '')
            ->getJson('/api/weddings/slug?'.http_build_query($query))->assertOk()->json('data');

        $this->assertTrue($check(['slug' => 'amina-and-tom'])['available']);
        $this->assertFalse($check(['slug' => $this->wedding->slug])['available']);
        $this->assertFalse($check(['slug' => 'admin'])['available']);
        $this->assertFalse($check(['slug' => 'Not A Slug'])['available']);
        $this->assertSame('amina-tom', $check(['name' => 'Amina & Tom'])['suggestion']);

        $this->actingAs($user, 'sanctum')->withHeader('X-Wedding', '')
            ->postJson('/api/weddings', ['partner_one' => 'A', 'slug' => $this->wedding->slug])
            ->assertUnprocessable()->assertJsonValidationErrors('slug');
    }

    public function test_only_owners_publish(): void
    {
        $editor = User::factory()->editor()->create();

        $this->actingAs($editor, 'sanctum')->patchJson('/api/wedding', ['published' => false])->assertForbidden();
        $this->actingAs($editor, 'sanctum')->getJson('/api/wedding')->assertOk()->assertJsonPath('data.role', 'editor');
    }
}
