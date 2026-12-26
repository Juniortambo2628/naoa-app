<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PragmaRX\Google2FA\Google2FA;
use Tests\TestCase;

/** Two-step sign-in (OKJT kit 0.4): setup, the sealed challenge, recovery codes. */
class TwoFactorTest extends TestCase
{
    use RefreshDatabase;

    private function signIn(string $email): \Illuminate\Testing\TestResponse
    {
        return $this->postJson('/api/login', ['email' => $email, 'password' => 'password123']);
    }

    public function test_turning_it_on_signing_in_with_a_code_and_with_a_recovery_code(): void
    {
        $user = User::factory()->create(['email' => 'ann@wedding.com', 'password' => bcrypt('password123')]);
        $auth = ['Authorization' => 'Bearer '.$user->createToken('t')->plainTextToken];

        $secret = $this->postJson('/api/2fa/setup', [], $auth)->assertOk()->json('secret');
        $this->postJson('/api/2fa/confirm', ['code' => '000000'], $auth)->assertStatus(422);
        $codes = $this->postJson('/api/2fa/confirm', ['code' => (new Google2FA)->getCurrentOtp($secret)], $auth)
            ->assertOk()->json('recovery_codes');
        $this->assertCount(8, $codes);
        $this->assertSame($codes, $this->getJson('/api/2fa/recovery-codes', $auth)->json('recovery_codes'));

        // The second step needs the challenge from the first: a code alone signs nobody in.
        $challenge = $this->signIn('ann@wedding.com')->assertOk()
            ->assertJsonPath('data.requires_2fa', true)->assertJsonMissingPath('data.token')->json('data.challenge');
        $this->postJson('/api/verify-2fa', ['email' => 'ann@wedding.com', 'code' => (new Google2FA)->getCurrentOtp($secret)])->assertStatus(422);
        $this->postJson('/api/verify-2fa', ['challenge' => $challenge, 'code' => (new Google2FA)->getCurrentOtp($secret)])
            ->assertOk()->assertJsonStructure(['data' => ['token', 'user']]);

        // A recovery code works once.
        $challenge = $this->signIn('ann@wedding.com')->json('data.challenge');
        $this->postJson('/api/verify-2fa', ['challenge' => $challenge, 'code' => $codes[0]])->assertOk();
        $challenge = $this->signIn('ann@wedding.com')->json('data.challenge');
        $this->postJson('/api/verify-2fa', ['challenge' => $challenge, 'code' => $codes[0]])->assertStatus(422);

        // New codes replace the old ones.
        $fresh = $this->postJson('/api/2fa/recovery-codes', [], $auth)->assertOk()->json('recovery_codes');
        $this->assertCount(8, $fresh);
        $this->assertEmpty(array_intersect($codes, $fresh));
    }
}
