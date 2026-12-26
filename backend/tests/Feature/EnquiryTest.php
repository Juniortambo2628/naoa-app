<?php

namespace Tests\Feature;

use App\Mail\EnquiryReceived;
use App\Mail\EnquiryReplied;
use App\Models\User;
use App\Models\Wedding;
use App\Notifications\EnquiryReceivedNotification;
use App\Notifications\EnquiryReplyNotification;
use App\Tenancy\CurrentWedding;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Notifications\AnonymousNotifiable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Okjt\Kit\Content\ContactMessage;
use Tests\TestCase;

/**
 * Enquiries from the wedding website, on the OKJT kit's contact form
 * (ContactMessage, per wedding), with Naoa's own branded emails.
 */
class EnquiryTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        Notification::fake();
        config()->set('okjt.contact.notify_email', 'team@naoa.test');
        $this->admin = User::factory()->create();
    }

    private function enquiry(array $attributes = []): ContactMessage
    {
        return ContactMessage::create($attributes + ['name' => 'John Guest', 'email' => 'john@example.com', 'topic' => 'guest', 'subject' => 'RSVP', 'message' => 'Can I bring my partner?', 'status' => 'new']);
    }

    public function test_a_guest_sends_an_enquiry_and_the_team_gets_naoas_email(): void
    {
        $this->postJson('/api/enquiries', ['name' => 'John Guest', 'email' => 'john@example.com', 'topic' => 'vendor', 'subject' => 'RSVP Question', 'message' => 'Can I bring my partner?'])
            ->assertCreated()->assertJson(['success' => true, 'message' => 'Your message has been sent successfully!']);

        $message = ContactMessage::sole();
        $this->assertSame(['vendor', 'new', $this->wedding->id], [$message->topic, $message->status, (int) $message->workspace_id]);
        Notification::assertSentTo(new AnonymousNotifiable, EnquiryReceivedNotification::class, function ($n, $channels, $notifiable) {
            $mail = $n->toMail($notifiable);

            return $notifiable->routes['mail'] === 'team@naoa.test' && $mail instanceof EnquiryReceived
                && $mail->hasTo('team@naoa.test') && $mail->hasReplyTo('john@example.com');
        });
    }

    public function test_only_the_three_kinds_of_sender_are_accepted_and_the_basics_are_required(): void
    {
        $this->postJson('/api/enquiries', [])->assertUnprocessable()->assertJsonValidationErrors(['name', 'email', 'message']);
        $this->postJson('/api/enquiries', ['name' => 'X', 'email' => 'x@example.com', 'message' => 'Hi', 'topic' => 'spam'])->assertUnprocessable()->assertJsonValidationErrors('topic');
    }

    public function test_the_admin_lists_newest_first_and_opening_one_marks_it_read(): void
    {
        $old = $this->enquiry(['subject' => 'Old']);
        DB::table('okjt_contact_messages')->where('id', $old->id)->update(['created_at' => now()->subDays(2)]);
        $this->enquiry(['subject' => 'New']);

        $this->actingAs($this->admin, 'sanctum')->getJson('/api/enquiries')->assertOk()
            ->assertJsonPath('data.data.0.subject', 'New')->assertJsonPath('data.data.1.topic', 'guest')->assertJsonPath('data.counts.new', 2);
        $this->actingAs($this->admin, 'sanctum')->getJson("/api/enquiries/{$old->id}")->assertOk()->assertJsonPath('data.name', 'John Guest');
        $this->assertSame('read', $old->fresh()->status);
    }

    public function test_the_admin_replies_by_naoas_email(): void
    {
        $enquiry = $this->enquiry(['email' => 'guest-reply@example.com']);

        $this->actingAs($this->admin, 'sanctum')->postJson("/api/enquiries/{$enquiry->id}/reply", ['message' => 'Yes, you can bring your partner!'])
            ->assertOk()->assertJsonPath('data.status', 'replied');

        $enquiry->refresh();
        $this->assertSame(['replied', 'Yes, you can bring your partner!'], [$enquiry->status, $enquiry->reply_message]);
        Notification::assertSentTo(new AnonymousNotifiable, EnquiryReplyNotification::class, function ($n, $channels, $notifiable) {
            $mail = $n->toMail($notifiable);

            return $mail instanceof EnquiryReplied && $mail->hasTo('guest-reply@example.com') && $mail->replyMessage === 'Yes, you can bring your partner!';
        });
        $this->actingAs($this->admin, 'sanctum')->postJson("/api/enquiries/{$enquiry->id}/reply", [])->assertUnprocessable()->assertJsonValidationErrors('message');
    }

    public function test_the_admin_deletes_an_enquiry(): void
    {
        $enquiry = $this->enquiry();
        $this->actingAs($this->admin, 'sanctum')->deleteJson("/api/enquiries/{$enquiry->id}")->assertOk()->assertJson(['success' => true]);
        $this->assertDatabaseMissing('okjt_contact_messages', ['id' => $enquiry->id]);
    }

    public function test_signed_out_people_cannot_read_or_answer_enquiries(): void
    {
        $enquiry = $this->enquiry();
        $this->getJson('/api/enquiries')->assertUnauthorized();
        $this->postJson("/api/enquiries/{$enquiry->id}/reply", ['message' => 'Hi'])->assertUnauthorized();
    }

    public function test_each_wedding_sees_only_its_own_enquiries(): void
    {
        $other = Wedding::factory()->create();
        $theirs = CurrentWedding::run($other, fn () => $this->enquiry(['subject' => 'Theirs']));
        $this->enquiry(['subject' => 'Ours']);

        $this->actingAs($this->admin, 'sanctum')->getJson('/api/enquiries')->assertOk()->assertJsonCount(1, 'data.data')->assertJsonPath('data.data.0.subject', 'Ours');
        $this->actingAs($this->admin, 'sanctum')->deleteJson("/api/enquiries/{$theirs->id}")->assertNotFound();
        $this->assertSame($other->id, (int) $theirs->fresh()->workspace_id);
    }

    public function test_enquiries_from_before_the_kit_are_copied_with_their_kind_and_status(): void
    {
        $migration = require database_path('migrations/2026_11_26_000002_move_enquiries_to_the_kit.php');
        $migration->down();
        DB::table('enquiries')->insert([
            ['wedding_id' => $this->wedding->id, 'name' => 'Amina', 'email' => 'amina@example.com', 'type' => 'vendor', 'subject' => 'Catering', 'message' => 'We cater', 'reply_message' => null, 'replied_at' => null, 'status' => 'pending', 'created_at' => now(), 'updated_at' => now()],
            ['wedding_id' => $this->wedding->id, 'name' => 'Brian', 'email' => 'brian@example.com', 'type' => 'guest', 'subject' => null, 'message' => 'Parking?', 'reply_message' => 'Yes', 'replied_at' => now(), 'status' => 'replied', 'created_at' => now(), 'updated_at' => now()],
            ['wedding_id' => $this->wedding->id, 'name' => 'Chebet', 'email' => 'chebet@example.com', 'type' => 'other', 'subject' => null, 'message' => 'Old', 'reply_message' => null, 'replied_at' => null, 'status' => 'closed', 'created_at' => now(), 'updated_at' => now()],
        ]);
        DB::table('revisions')->insert(['module' => 'enquiries', 'subject_type' => 'App\\Models\\Enquiry', 'subject_id' => 1, 'subject_label' => 'Amina', 'action' => 'created', 'after' => json_encode(['message' => 'We cater']), 'created_at' => now(), 'updated_at' => now()]);

        $migration->up();

        $this->assertSame([['Amina', 'vendor', 'new'], ['Brian', 'guest', 'replied'], ['Chebet', 'other', 'archived']],
            ContactMessage::query()->orderBy('id')->get()->map(fn ($m) => [$m->name, $m->topic, $m->status])->all());
        $this->assertSame(0, DB::table('revisions')->where('subject_type', 'App\\Models\\Enquiry')->count(), 'copies of the messages in the history are gone');
    }
}
