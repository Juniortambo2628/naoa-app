<?php

namespace Tests\Feature;

use App\Models\User;
use App\Notifications\VerifyEmailAddress;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class EmailVerificationTest extends TestCase
{
    use RefreshDatabase;

    public function test_unverified_user_cannot_login(): void
    {
        $user = User::factory()->unverified()->create([
            'email' => 'new@wedding.com',
            'password' => bcrypt('password123'),
        ]);

        $response = $this->postJson('/api/login', [
            'email' => 'new@wedding.com',
            'password' => 'password123',
        ]);

        $response->assertOk()
            ->assertJsonPath('data.requires_verification', true)
            ->assertJsonPath('data.email', 'new@wedding.com');

        $this->assertGuest();
    }

    public function test_register_sends_verification_and_withholds_token(): void
    {
        Notification::fake();

        $response = $this->postJson('/api/register', [
            'name' => 'New Couple',
            'email' => 'couple@wedding.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'account_type' => 'couple',
            'accept_terms' => true,
        ]);

        $response->assertCreated()
            ->assertJsonPath('data.requires_verification', true)
            ->assertJsonPath('data.email', 'couple@wedding.com');

        $this->assertDatabaseHas('users', [
            'email' => 'couple@wedding.com',
            'email_verified_at' => null,
        ]);

        Notification::assertSentTo(User::where('email', 'couple@wedding.com')->first(), VerifyEmailAddress::class);
    }

    public function test_user_can_verify_email_with_correct_hash(): void
    {
        $user = User::factory()->unverified()->create(['email' => 'check@wedding.com']);

        $response = $this->postJson('/api/email/verify', $this->verificationLinkParts($user));

        $response->assertOk()
            ->assertJsonPath('data.email_verified', true)
            ->assertJsonStructure(['data' => ['token', 'user', 'weddings']]);

        $this->assertNotNull($user->fresh()->email_verified_at);
    }

    public function test_wrong_hash_is_rejected(): void
    {
        $user = User::factory()->unverified()->create(['email' => 'check@wedding.com']);

        // A signed link whose address isn't this user's: refused.
        $response = $this->postJson('/api/email/verify', ['hash' => sha1('wrong@address.com')] + $this->verificationLinkParts($user));

        $response->assertStatus(403);
        $this->assertNull($user->fresh()->email_verified_at);
    }

    public function test_a_link_made_without_the_server_is_rejected(): void
    {
        // The id and the hash of the address alone used to be enough.
        $user = User::factory()->unverified()->create(['email' => 'guess@wedding.com']);

        $this->postJson('/api/email/verify', ['id' => $user->id, 'hash' => sha1('guess@wedding.com')])->assertStatus(403);
        $this->assertNull($user->fresh()->email_verified_at);
    }

    public function test_resend_sends_a_new_email_for_unverified_address(): void
    {
        Notification::fake();
        User::factory()->unverified()->create(['email' => 'slow@wedding.com']);

        $this->postJson('/api/email/resend', ['email' => 'slow@wedding.com'])
            ->assertOk();

        Notification::assertSentTo(
            User::where('email', 'slow@wedding.com')->first(),
            VerifyEmailAddress::class
        );
    }

    public function test_resend_does_not_leak_whether_an_account_exists(): void
    {
        Notification::fake();

        $this->postJson('/api/email/resend', ['email' => 'nobody@wedding.com'])
            ->assertOk()
            ->assertJsonPath('message', 'If that address needs verifying, a new email is on its way.');

        Notification::assertNothingSent();
    }

    public function test_verified_user_still_logs_in_normally(): void
    {
        User::factory()->create([
            'email' => 'ok@wedding.com',
            'password' => bcrypt('password123'),
        ]);

        $this->postJson('/api/login', [
            'email' => 'ok@wedding.com',
            'password' => 'password123',
        ])->assertOk()->assertJsonPath('data.token', fn ($token) => ! empty($token));
    }

    public function test_verify_and_resend_work_without_a_wedding_header(): void
    {
        // The verification link opens in a plain browser: no X-Wedding.
        $user = User::factory()->unverified()->create(['email' => 'solo@wedding.com']);
        $this->withHeader('X-Wedding', '');

        $this->postJson('/api/email/verify', $this->verificationLinkParts($user))->assertOk()->assertJsonPath('data.email_verified', true);

        Notification::fake();
        User::factory()->unverified()->create(['email' => 'waiting@wedding.com']);
        $this->postJson('/api/email/resend', ['email' => 'waiting@wedding.com'])->assertOk();
        Notification::assertSentTo(
            User::where('email', 'waiting@wedding.com')->first(),
            VerifyEmailAddress::class
        );
    }
}
