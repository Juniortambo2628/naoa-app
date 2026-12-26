<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PasskeyTest extends TestCase
{
    use RefreshDatabase;

    public function test_login_options_endpoint_is_public(): void
    {
        $response = $this->getJson('/api/passkeys/login/options');

        $response->assertOk()->assertJsonStructure(['data' => ['options']]);
    }

    public function test_registering_a_passkey_requires_a_session_token(): void
    {
        $this->getJson('/api/passkeys/options')->assertUnauthorized();
        $this->postJson('/api/passkeys', ['name' => 'x', 'credential' => []])->assertUnauthorized();
        $this->getJson('/api/passkeys')->assertUnauthorized();
    }

    public function test_signed_in_user_can_list_their_empty_passkeys(): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('t')->plainTextToken;

        $response = $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/passkeys')
            ->assertOk();

        $this->assertSame(0, count($response->json('data')));
    }

    public function test_login_options_returns_webauthn_options_shape(): void
    {
        $options = $this->getJson('/api/passkeys/login/options')->assertOk()->json('data.options');

        $this->assertArrayHasKey('challenge', $options);
        $this->assertArrayHasKey('rpId', $options);
    }
}
