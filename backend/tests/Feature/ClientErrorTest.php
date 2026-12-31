<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Log;
use Mockery;
use Tests\TestCase;

/** Errors in a visitor's browser: what is written down, and the pages that never report one. */
class ClientErrorTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_keeps_the_page_without_names_codes_emails_or_link_details(): void
    {
        $kept = null;
        $channel = Mockery::mock();
        $channel->shouldReceive('warning')->once()->andReturnUsing(function ($message, $context) use (&$kept) {
            $kept = $context + ['message' => $message];
        });
        Log::shouldReceive('channel')->with('okjt_client')->andReturn($channel);

        $this->postJson('/api/client-errors', [
            'message' => 'Nothing for wanjiku@example.com at https://naoa.test/w/amina-tom/invitation/LO2J85UX?t=secret',
            'page' => 'https://naoa.test/w/amina-tom/rsvp/LO2J85UX?t=secret',
            'source' => 'https://naoa.test/w/amina-tom',
            'stack' => "Error: boom\n at https://naoa.test/assets/app.js:12:5\n at /api/guests/code/LO2J85UX/rsvp",
        ])->assertNoContent();

        $this->assertSame('/w/-/rsvp/-', $kept['page']);
        $this->assertStringContainsString('app.js:12:5', $kept['stack']);
        $this->assertDoesNotMatchRegularExpression('/amina|LO2J85UX|wanjiku|secret/', json_encode($kept));
    }

    public function test_nothing_is_kept_from_a_page_an_emailed_link_opens(): void
    {
        Log::shouldReceive('channel')->never();

        foreach (['verify-email/1/a-secret', 'accept-invite?token=x', 'auth/google?code=x', 'w/amina-tom/admin/accept-invite?token=x'] as $page) {
            $this->postJson('/api/client-errors', ['message' => 'boom', 'page' => "https://naoa.test/{$page}"])->assertNoContent();
        }
    }
}
