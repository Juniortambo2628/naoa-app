<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TranslateTest extends TestCase
{
    use RefreshDatabase;

    public function test_only_languages_google_can_translate_into_are_accepted(): void
    {
        $admin = User::factory()->create();

        // Kikuyu has no machine translation: the couple writes it by hand.
        $this->actingAs($admin, 'sanctum')
            ->postJson('/api/translate', ['text' => 'Karibu', 'target_lang' => 'ki'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('target_lang');

        $this->actingAs($admin, 'sanctum')
            ->postJson('/api/translate', ['text' => str_repeat('a', 5001), 'target_lang' => 'sw'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('text');
    }

    public function test_guests_cannot_use_the_translator(): void
    {
        $this->postJson('/api/translate', ['text' => 'Hello', 'target_lang' => 'sw'])->assertUnauthorized();
    }
}
