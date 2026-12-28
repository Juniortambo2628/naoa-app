<?php

namespace Tests\Feature;

use App\Mail\InvitationEmail;
use App\Mail\RSVPConfirmation;
use App\Models\Event;
use App\Models\Guest;
use App\Models\Setting;
use App\Tenancy\CurrentWedding;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Emails never give a guest a wedding date the couple hasn't chosen (an empty date used to read as today). */
class NoMadeUpWeddingDateTest extends TestCase
{
    use RefreshDatabase;

    private function guest(): Guest
    {
        return Guest::factory()->create(['rsvp_status' => 'confirmed']);
    }

    public function test_emails_say_the_date_is_to_be_confirmed_until_there_is_one(): void
    {
        Setting::updateOrCreate(['key' => 'wedding_date'], ['value' => '']);
        CurrentWedding::get()?->update(['event_date' => null]);

        foreach ([new RSVPConfirmation($this->guest(), true), new InvitationEmail($this->guest())] as $mail) {
            $html = $mail->render();
            $this->assertStringContainsString('Date to be confirmed', $html);
            $this->assertStringNotContainsString(now()->format('F jS, Y'), $html);
            $this->assertStringNotContainsString('calendar.google.com', $html);
        }
        $this->assertStringContainsString('Please respond as soon as you can.', $html);
    }

    public function test_emails_give_the_date_and_the_calendar_links_once_chosen(): void
    {
        Setting::updateOrCreate(['key' => 'wedding_date'], ['value' => '2099-06-12']);

        foreach ([new RSVPConfirmation($this->guest(), true), new InvitationEmail($this->guest())] as $mail) {
            $html = $mail->render();
            $this->assertStringContainsString('June 12th, 2099', $html);
            $this->assertStringContainsString('calendar.google.com', $html);
        }
        $this->assertStringContainsString('Please respond by May 12th, 2099.', $html);
    }

    public function test_another_event_without_a_date_doesnt_borrow_the_weddings(): void
    {
        Setting::updateOrCreate(['key' => 'wedding_date'], ['value' => '2099-06-12']);
        $event = (new Event)->forceFill(['id' => 99, 'name' => 'Ruracio', 'is_main' => false]);

        $html = (new InvitationEmail($this->guest(), null, $event))->render();

        $this->assertStringContainsString('a date to be confirmed', $html);
        $this->assertStringNotContainsString('calendar.google.com', $html);
        $this->assertStringContainsString('Please respond as soon as you can.', $html);
    }
}
