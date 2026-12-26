<?php

namespace Tests\Feature;

use App\Mail\RsvpReminderMail;
use App\Models\Event;
use App\Models\Guest;
use App\Models\Setting;
use App\Models\User;
use App\Services\GuestMergeService;
use App\Services\Privacy\GuestEraser;
use App\Services\WeddingEraser;
use App\Tenancy\CurrentWedding;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Okjt\Kit\Messaging\MessageLog;
use Okjt\Kit\Messaging\WhatsApp\FakeWhatsAppGateway;
use Okjt\Kit\Messaging\WhatsApp\LogGateway;
use Okjt\Kit\Messaging\WhatsApp\WhatsAppGateway;
use Tests\TestCase;

/** One reminder to RSVP, only to a guest who asked, by email or on WhatsApp, where they said. People are made up. */
class RsvpReminderTest extends TestCase
{
    private FakeWhatsAppGateway $meta;

    private Guest $guest;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        Http::preventStrayRequests();
        $this->at('2027-04-01 09:00');
        $this->app->instance(WhatsAppGateway::class, $this->meta = new FakeWhatsAppGateway);
        config(['okjt.switches.whatsapp.default' => true]);
        $this->wedding->update(['event_date' => '2027-06-12', 'published_at' => now()]);
        Setting::create(['key' => 'bride_name', 'value' => 'Amina']);
        Setting::create(['key' => 'groom_name', 'value' => 'Tom']);
        // The phone the couple typed is never the one written to.
        $this->guest = Guest::factory()->create(['name' => 'Akinyi Achieng', 'phone' => '0712000111', 'rsvp_status' => 'pending']);
    }

    private function at(string $time): void
    {
        $this->travelTo(Carbon::parse($time, 'Africa/Nairobi'));
    }

    private function url(?Guest $guest = null, string $path = '/reminder'): string
    {
        return '/api/guests/code/'.($guest ?? $this->guest)->unique_code.$path;
    }

    private function ask(string $number = '0722 000 111', ?Guest $guest = null)
    {
        return $this->postJson($this->url($guest), ['via' => 'whatsapp', 'contact' => $number, 'agree' => true])->assertOk();
    }

    private function remind(): void
    {
        $this->artisan('rsvps:remind')->assertSuccessful();
        CurrentWedding::set($this->wedding);
    }

    public function test_a_guest_asks_with_their_own_number_and_their_yes(): void
    {
        $this->getJson($this->url(path: ''))->assertOk()
            ->assertJsonPath('data.reminder', ['open' => true, 'ways' => ['email', 'whatsapp'], 'asked' => false, 'via' => null, 'on' => '2027-05-05']);
        $this->postJson($this->url(), ['via' => 'whatsapp', 'contact' => '0722 000 111'])->assertStatus(422)->assertJsonValidationErrors('agree');
        $this->postJson($this->url(), ['via' => 'whatsapp', 'contact' => '7700 900 123', 'agree' => true])->assertStatus(422)->assertJsonValidationErrors('contact');
        $this->ask()->assertJsonPath('data', ['open' => true, 'ways' => ['email', 'whatsapp'], 'asked' => true, 'via' => 'whatsapp', 'on' => '2027-05-05']);

        $row = DB::table('guests')->where('id', $this->guest->id)->first();
        $this->assertStringNotContainsString('722000111', $row->reminder_contact);
        // Nobody is given the number: not with the invitation's code, not on the couple's list, not in the history.
        $this->assertStringNotContainsString('722000111', $this->getJson($this->url(path: ''))->getContent());
        $list = $this->actingAs(User::factory()->create(), 'sanctum')->getJson('/api/guests')->assertOk();
        $list->assertJsonPath('data.0.asked_for_reminder', true);
        $this->assertStringNotContainsString('reminder_contact', $list->getContent());
        $this->assertStringNotContainsString('reminder_contact', DB::table('revisions')->get()->toJson());

        // And can take it back, even while WhatsApp is off.
        config(['okjt.switches.whatsapp.default' => false]);
        $this->postJson($this->url(), [])->assertOk()->assertJsonPath('data.asked', false);
        $this->assertNull(DB::table('guests')->where('id', $this->guest->id)->value('reminder_contact'));
    }

    private function askByEmail(string $email = 'akinyi.new@example.com')
    {
        return $this->postJson($this->url(), ['via' => 'email', 'contact' => $email, 'agree' => true]);
    }

    public function test_by_email_it_works_with_whatsapp_off_and_goes_once_to_the_address_they_gave(): void
    {
        config(['okjt.switches.whatsapp.default' => false]);
        $this->askByEmail('not an email')->assertStatus(422)->assertJsonValidationErrors('contact');
        $this->askByEmail()->assertOk()->assertJsonPath('data', ['open' => true, 'ways' => ['email'], 'asked' => true, 'via' => 'email', 'on' => '2027-05-05']);
        $this->assertStringNotContainsString('akinyi.new', DB::table('guests')->where('id', $this->guest->id)->value('reminder_contact'));
        $this->assertStringNotContainsString('akinyi.new', $this->getJson($this->url(path: ''))->getContent());

        $this->at('2027-05-05 10:00');
        $this->remind();
        $this->remind();
        Mail::assertSentCount(1);
        Mail::assertSent(RsvpReminderMail::class, function (RsvpReminderMail $mail) {
            $mail->assertHasSubject('Your reminder to RSVP to Amina & Tom');
            $mail->assertSeeInHtml('they’d love your answer by 12 May 2027');
            $mail->assertSeeInHtml('/rsvp/'.$this->guest->unique_code);

            return $mail->hasTo('akinyi.new@example.com');
        });
        $this->assertSame([], $this->meta->sent);
        $this->assertNull($this->guest->fresh()->reminder_contact);
        $this->getJson($this->url(path: ''))->assertJsonPath('data.reminder.open', false);
    }

    public function test_an_email_that_couldnt_be_sent_is_tried_again_the_next_day(): void
    {
        $this->askByEmail()->assertOk();
        $this->at('2027-05-05 10:00');
        $mail = Mail::getFacadeRoot();
        Mail::shouldReceive('to')->once()->andThrow(new \RuntimeException('Mail server down'));
        $this->remind();
        $this->assertNotNull($this->guest->fresh()->reminder_contact);

        Mail::swap($mail);
        $this->at('2027-05-06 10:00');
        $this->remind();
        Mail::assertSentCount(1);
    }

    public function test_it_goes_once_a_week_before_the_date_to_reply_by(): void
    {
        $this->ask();
        $this->at('2027-05-04 10:00');
        $this->remind();
        $this->assertSame([], $this->meta->sent);

        $this->at('2027-05-05 10:00');
        $this->remind();
        $this->remind();
        $this->assertCount(1, $this->meta->sent);
        $sent = $this->meta->sent[0];
        $this->assertSame('254722000111', ltrim($sent['to'], '+'));
        $this->assertSame('naoa_rsvp', $sent['template']);
        $this->assertSame(['Amina & Tom', '12 June 2027', '12 May 2027'], array_slice($sent['params'], 0, 3));
        $this->assertStringEndsWith('/rsvp/'.$this->guest->unique_code, $sent['params'][3]);
        $this->assertStringContainsString('RSVP to Amina & Tom. The wedding is on 12 June 2027', MessageLog::first()->body);

        // Used, so gone; and not offered again.
        $this->assertNull($this->guest->fresh()->reminder_contact);
        $this->getJson($this->url(path: ''))->assertJsonPath('data.reminder.open', false);
    }

    public function test_someone_who_answered_isnt_reminded_and_their_number_goes(): void
    {
        $this->ask();
        $this->guest->fresh()->update(['rsvp_status' => 'confirmed']);
        $this->remind();
        $this->assertNull($this->guest->fresh()->reminder_contact);
        $this->at('2027-05-05 10:00');
        $this->remind();
        $this->assertSame([], $this->meta->sent);
        $this->postJson($this->url(), ['via' => 'whatsapp', 'contact' => '0722 000 111', 'agree' => true])->assertStatus(422);
    }

    public function test_someone_no_longer_invited_to_the_wedding_day_isnt_reminded(): void
    {
        $this->ask();
        $this->guest->eventGuests()->where('event_id', Event::main()->id)->delete();
        $this->getJson($this->url(path: ''))->assertJsonPath('data.reminder.open', false);
        $this->at('2027-05-05 10:00');
        $this->remind();
        $this->assertSame([], $this->meta->sent);
        $this->assertNull($this->guest->fresh()->reminder_contact);
    }

    public function test_asked_late_it_comes_two_days_later_and_too_late_it_isnt_offered(): void
    {
        $this->at('2027-05-09 23:30');
        $this->ask()->assertJsonPath('data.on', '2027-05-11');
        $this->at('2027-05-11 10:00');
        $this->remind();
        $this->assertCount(1, $this->meta->sent);

        $other = Guest::factory()->create(['rsvp_status' => 'pending']);
        $this->getJson($this->url($other, ''))->assertJsonPath('data.reminder.open', false);
        $this->postJson($this->url($other), ['via' => 'whatsapp', 'contact' => '0722 000 222', 'agree' => true])->assertStatus(422);
    }

    public function test_a_wedding_moved_past_its_reply_date_sends_nothing_and_lets_numbers_go(): void
    {
        $this->ask();
        $this->wedding->update(['event_date' => '2027-04-20']);
        $this->remind();
        $this->assertSame([], $this->meta->sent);
        $this->assertNull($this->guest->fresh()->reminder_contact);
    }

    public function test_nothing_goes_while_off_or_for_a_wedding_that_isnt_open(): void
    {
        $this->ask();
        $this->at('2027-05-05 10:00');
        config(['okjt.switches.whatsapp.default' => false]);
        $this->remind();
        config(['okjt.switches.whatsapp.default' => true]);
        $this->wedding->update(['published_at' => null]);
        $this->remind();
        $this->assertSame([], $this->meta->sent);
        // Open again while there is still time: it goes then.
        $this->wedding->update(['published_at' => now()]);
        $this->at('2027-05-07 10:00');
        $this->remind();
        $this->assertCount(1, $this->meta->sent);
    }

    public function test_guests_from_abroad_and_a_duplicate_merged(): void
    {
        $this->ask('+44 7700 900123');
        $keep = Guest::factory()->create(['rsvp_status' => 'pending']);
        app(GuestMergeService::class)->merge($keep, [$this->guest->id]);
        $this->at('2027-05-05 10:00');
        $this->remind();
        $this->assertSame(['447700900123'], array_map(fn ($m) => ltrim($m['to'], '+'), $this->meta->sent));
    }

    public function test_erasing_takes_the_number_and_the_message(): void
    {
        $this->ask();
        $waiting = Guest::factory()->create(['rsvp_status' => 'pending']);
        $this->at('2027-05-05 10:00');
        $this->remind();
        $this->at('2027-05-05 11:00');
        $this->ask('0722 000 333', $waiting);
        $this->assertSame(1, MessageLog::count());
        app(GuestEraser::class)->eraseWedding($this->wedding->id);
        $this->assertSame(0, MessageLog::count());
        $this->assertNull(DB::table('guests')->where('id', $waiting->id)->value('reminder_contact'));

        MessageLog::create(['channel' => 'whatsapp', 'recipient' => '254722000333', 'status' => 'sent', 'subject_type' => $waiting->getMorphClass(), 'subject_id' => $waiting->id]);
        app(WeddingEraser::class)->erase($this->wedding);
        $this->assertSame(0, MessageLog::count());
    }

    public function test_the_template_fits_metas_rules_and_nothing_leaves_without_a_token(): void
    {
        $this->assertLessThanOrEqual(60, mb_strlen(config('whatsapp.footer')));
        foreach (config('whatsapp.templates') as $name => $t) {
            $this->assertMatchesRegularExpression('/^[a-z0-9_]+$/', $name);
            $this->assertLessThanOrEqual(1024, mb_strlen($t['body']));
            // Meta refuses a body that starts or ends with a filled-in value.
            $this->assertDoesNotMatchRegularExpression('/^\{\{|\}\}\W*$/', $t['body']);
            $this->assertSame(count($t['example']), preg_match_all('/\{\{\d\}\}/', $t['body']));
        }
        $this->artisan('whatsapp:templates')->expectsOutputToContain('naoa_rsvp')->assertSuccessful();
        $this->assertSame(LogGateway::class, config('okjt.whatsapp.gateway'));
        $this->app->forgetInstance(WhatsAppGateway::class);
        $this->app->bind(WhatsAppGateway::class, LogGateway::class);
        $this->getJson($this->url(path: ''))->assertJsonPath('data.reminder.ways', ['email']);
        $this->postJson($this->url(), ['via' => 'whatsapp', 'contact' => '0722 000 111', 'agree' => true])->assertStatus(422)->assertJsonValidationErrors('via');
    }
}
