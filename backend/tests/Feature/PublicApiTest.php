<?php

namespace Tests\Feature;

use App\Models\Guest;
use App\Models\Setting;
use App\Models\Table;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class PublicApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_tables_endpoint_returns_tables_with_guests(): void
    {
        $table = Table::create([
            'name' => 'Family Table',
            'capacity' => 8,
            'type' => 'round',
        ]);

        Guest::create([
            'name' => 'Kevin Example',
            'unique_code' => 'LO2J85UX',
            'group' => 'Family',
            'table_id' => $table->id,
        ]);

        $response = $this->getJson('/api/tables/public');

        $response->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonFragment(['name' => 'Family Table']);
    }

    public function test_public_tables_endpoint_is_unauthenticated(): void
    {
        Table::create(['name' => 'Test', 'capacity' => 4, 'type' => 'round']);

        $response = $this->getJson('/api/tables/public');

        $response->assertOk();
    }

    public function test_weather_endpoint_returns_forecast(): void
    {
        // Stub the upstream Open-Meteo call so the test is deterministic and
        // doesn't depend on a live third-party service (which would make the
        // suite flaky and unusable as a deploy gate).
        Http::fake([
            'api.open-meteo.com/*' => Http::response([
                'daily' => [
                    'time' => ['2026-11-14'],
                    'temperature_2m_max' => [27.5],
                    'temperature_2m_min' => [18.1],
                    'precipitation_probability_max' => [10],
                    'weathercode' => [1],
                ],
            ], 200),
        ]);

        Setting::create(['key' => 'venue_lat', 'value' => '-1.2921', 'group' => 'general']);
        Setting::create(['key' => 'venue_lng', 'value' => '36.8219', 'group' => 'general']);

        $response = $this->getJson('/api/weather');

        $response->assertOk();
    }

    public function test_weather_endpoint_is_unauthenticated(): void
    {
        $response = $this->getJson('/api/weather');

        // Should not return 401/403
        $response->assertDontSee('Unauthenticated');
    }

    public function test_settings_endpoint_returns_venue_coordinates(): void
    {
        Setting::create(['key' => 'venue_lat', 'value' => '-1.2921', 'group' => 'general']);
        Setting::create(['key' => 'venue_lng', 'value' => '36.8219', 'group' => 'general']);

        $admin = \App\Models\User::factory()->create();

        $response = $this->actingAs($admin, 'sanctum')
            ->getJson('/api/settings');

        $response->assertOk()
            ->assertJsonFragment(['venue_lat' => '-1.2921'])
            ->assertJsonFragment(['venue_lng' => '36.8219']);
    }

    public function test_health_check_endpoint(): void
    {
        $admin = \App\Models\User::factory()->create();

        $response = $this->actingAs($admin, 'sanctum')
            ->getJson('/api/test/health');

        $response->assertOk()
            ->assertJsonStructure([
                'data' => [
                    'status',
                    'checks' => ['database' => ['label', 'status', 'message'], 'cache', 'mail', 'queue', 'storage', 'broadcasting'],
                    'counts' => ['guests', 'tables'],
                    'timestamp',
                ],
            ])
            // Live updates go nowhere in tests, and the check says so.
            ->assertJsonPath('data.checks.broadcasting.status', 'warning');
    }

    public function test_stats_endpoint(): void
    {
        $admin = \App\Models\User::factory()->create();

        $response = $this->actingAs($admin, 'sanctum')
            ->getJson('/api/test/stats');

        $response->assertOk()
            ->assertJsonStructure(['data' => ['guests', 'tables', 'polaroid_images', 'schedule_events', 'live_updates']]);
    }

    public function test_simulate_live_update_requires_message(): void
    {
        $admin = \App\Models\User::factory()->create();

        $response = $this->actingAs($admin, 'sanctum')
            ->postJson('/api/test/simulate/live-update', []);

        $response->assertStatus(422)
            ->assertJsonValidationErrors('message');
    }

    public function test_simulate_live_update_creates_record(): void
    {
        $admin = \App\Models\User::factory()->create();

        $response = $this->actingAs($admin, 'sanctum')
            ->postJson('/api/test/simulate/live-update', [
                'message' => 'Ceremony starting soon!',
                'type' => 'normal',
            ]);

        $response->assertOk()
            ->assertJsonFragment(['message' => 'Live update posted']);

        $this->assertDatabaseHas('live_updates', [
            'message' => 'Ceremony starting soon!',
            'type' => 'normal',
        ]);
    }

    /** Everyone at the venue shares its WiFi, so they reach us from one address. */
    public function test_a_full_venue_can_look_at_the_wedding_at_once(): void
    {
        for ($guest = 0; $guest < 25; $guest++) {
            foreach (['content', 'public/settings', 'gallery', 'gifts'] as $path) {
                $this->getJson("/api/{$path}")->assertOk();
            }
        }
    }

    public function test_looking_round_a_wedding_does_not_use_up_sign_ins(): void
    {
        for ($i = 0; $i < 20; $i++) {
            $this->getJson('/api/public/settings')->assertOk();
        }
        $signIn = fn () => $this->postJson('/api/login', ['email' => 'nobody@example.com', 'password' => 'wrong-password']);
        $this->assertNotSame(429, $signIn()->status());

        // Guessing passwords is still stopped.
        foreach (range(1, 14) as $i) {
            $signIn();
        }
        $signIn()->assertStatus(429);
    }
}
