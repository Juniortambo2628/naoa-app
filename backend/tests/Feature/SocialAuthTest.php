<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use Tests\TestCase;

/**
 * The Google routes are person-level: the browser arrives with no
 * X-Wedding header at all (and Google's redirect never sends one), so
 * ResolveWedding must let them through like /api/login.
 */
class SocialAuthTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->withHeader('X-Wedding', ''); // a plain browser link, no wedding
        config([
            'services.google.client_id' => 'test-client-id',
            'services.google.client_secret' => 'test-client-secret',
            'services.google.redirect' => 'https://naoa.okjtech.co.ke/api/auth/google/callback',
        ]);
    }

    public function test_google_redirect_leaves_for_google_without_a_wedding(): void
    {
        $location = $this->get('/api/auth/google')
            ->assertRedirect()
            ->headers->get('location');

        $this->assertStringContainsString('accounts.google.com', (string) $location);
        $this->assertStringContainsString('test-client-id', (string) $location);
    }

    public function test_one_time_code_exchanges_for_a_token_without_a_wedding(): void
    {
        $user = User::factory()->create(['email' => 'google@wedding.com']);
        Cache::put('social-login:abc123', $user->id, now()->addMinutes(5));

        $this->postJson('/api/auth/google', ['code' => 'abc123'])
            ->assertOk()
            ->assertJsonPath('data.token', fn ($token) => ! empty($token))
            ->assertJsonPath('data.user.email', 'google@wedding.com');
    }

    public function test_expired_one_time_code_is_refused(): void
    {
        $this->postJson('/api/auth/google', ['code' => Str::random(40)])
            ->assertStatus(422);
    }
}
