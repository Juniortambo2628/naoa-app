<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/** The Test Lab sends real email, so every one of its routes needs a signed-in admin. */
class TestLabRoutesTest extends TestCase
{
    use RefreshDatabase;

    public function test_nobody_signed_out_can_make_naoa_send_a_flight_email(): void
    {
        Mail::fake();

        $this->postJson('/api/test/flight-notification', ['email' => 'anyone@example.com', 'type' => 'delayed'])
            ->assertUnauthorized();

        Mail::assertNothingSent();
    }

    public function test_a_signed_in_admin_still_can(): void
    {
        Mail::fake();

        $this->actingAs(User::factory()->create(), 'sanctum')
            ->postJson('/api/test/flight-notification', ['email' => 'me@example.com', 'type' => 'delayed'])
            ->assertOk();

        Mail::assertSent(\App\Mail\FlightStatusNotification::class, fn ($m) => $m->hasTo('me@example.com'));
    }

    public function test_every_test_lab_route_needs_sign_in(): void
    {
        foreach ([['post', '/api/test/email'], ['get', '/api/test/health'], ['get', '/api/test/stats'],
            ['post', '/api/test/simulate/live-update'], ['post', '/api/test/simulate/polaroid']] as [$method, $url]) {
            $this->json($method, $url)->assertUnauthorized();
        }
    }
}
