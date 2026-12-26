<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Okjt\Kit\Content\Faq;
use Tests\TestCase;

class FaqTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->create();
    }

    private int $made = 0;

    private function faq(array $attributes = []): Faq
    {
        $this->made++;

        return Faq::create($attributes + ['question' => "Question {$this->made}?", 'answer' => 'An answer.', 'order' => $this->made]);
    }

    public function test_public_can_list_faqs(): void
    {
        foreach (range(1, 5) as $n) {
            $this->faq();
        }

        $response = $this->getJson('/api/faqs');

        $response->assertOk()
            ->assertJsonCount(5, 'data')
            ->assertJsonStructure([
                'data' => [
                    '*' => ['id', 'question', 'answer', 'order'],
                ],
            ]);
    }

    public function test_faqs_are_ordered(): void
    {
        $this->faq(['order' => 3, 'question' => 'Third']);
        $this->faq(['order' => 1, 'question' => 'First']);
        $this->faq(['order' => 2, 'question' => 'Second']);

        $response = $this->getJson('/api/faqs');

        $response->assertOk();
        $data = $response->json('data');
        $this->assertEquals('First', $data[0]['question']);
        $this->assertEquals('Second', $data[1]['question']);
        $this->assertEquals('Third', $data[2]['question']);
    }

    public function test_admin_can_create_faq(): void
    {
        $response = $this->actingAs($this->admin, 'sanctum')
            ->postJson('/api/faqs', [
                'question' => 'What is the dress code?',
                'answer' => 'Semi-formal attire is required.',
            ]);

        $response->assertStatus(201)
            ->assertJson([
                'success' => true,
                'data' => [
                    'question' => 'What is the dress code?',
                    'answer' => 'Semi-formal attire is required.',
                ],
            ]);

        $this->assertDatabaseHas('faqs', ['question' => 'What is the dress code?']);
    }

    public function test_admin_can_update_faq(): void
    {
        $faq = $this->faq(['question' => 'Old Question']);

        $response = $this->actingAs($this->admin, 'sanctum')
            ->putJson("/api/faqs/{$faq->id}", [
                'question' => 'Updated Question',
                'answer' => 'Updated Answer',
            ]);

        $response->assertOk()
            ->assertJson([
                'success' => true,
                'data' => ['question' => 'Updated Question'],
            ]);

        $this->assertDatabaseHas('faqs', ['id' => $faq->id, 'question' => 'Updated Question']);
    }

    public function test_admin_can_delete_faq(): void
    {
        $faq = $this->faq();

        $response = $this->actingAs($this->admin, 'sanctum')
            ->deleteJson("/api/faqs/{$faq->id}");

        $response->assertOk()
            ->assertJson(['success' => true]);

        $this->assertDatabaseMissing('faqs', ['id' => $faq->id]);
    }

    public function test_unauthenticated_user_cannot_create_faq(): void
    {
        $response = $this->postJson('/api/faqs', [
            'question' => 'Test?',
            'answer' => 'Test Answer',
        ]);

        $response->assertStatus(401);
    }

    public function test_create_faq_requires_question_and_answer(): void
    {
        $response = $this->actingAs($this->admin, 'sanctum')
            ->postJson('/api/faqs', []);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['question', 'answer']);
    }

    public function test_update_faq_requires_question_and_answer(): void
    {
        $faq = $this->faq();

        $response = $this->actingAs($this->admin, 'sanctum')
            ->putJson("/api/faqs/{$faq->id}", [
                'question' => '',
                'answer' => '',
            ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['question', 'answer']);
    }

    public function test_admin_can_reorder_faqs(): void
    {
        [$a, $b] = [$this->faq(), $this->faq()];

        $this->actingAs($this->admin, 'sanctum')
            ->putJson('/api/faqs/reorder', ['ids' => [$b->id, $a->id]])
            ->assertOk();

        $this->assertSame([1, 2], [$b->fresh()->order, $a->fresh()->order]);
    }

    public function test_reorder_rejects_unknown_faqs(): void
    {
        $this->actingAs($this->admin, 'sanctum')
            ->putJson('/api/faqs/reorder', ['ids' => [999]])
            ->assertStatus(422);
    }

    public function test_each_wedding_has_its_own_faqs(): void
    {
        $ours = $this->faq(['question' => 'Ours?']);
        $other = \App\Models\Wedding::factory()->create();
        $theirs = \App\Tenancy\CurrentWedding::run($other, fn () => Faq::create(['question' => 'Theirs?', 'answer' => 'A', 'order' => 1]));

        $this->assertSame($this->wedding->id, (int) $ours->wedding_id);
        $this->assertSame($other->id, (int) $theirs->wedding_id);
        $this->getJson('/api/faqs')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.question', 'Ours?');
        $this->actingAs($this->admin, 'sanctum')->deleteJson("/api/faqs/{$theirs->id}")->assertNotFound();
        $this->actingAs($this->admin, 'sanctum')->putJson('/api/faqs/reorder', ['ids' => [$theirs->id, $ours->id]])->assertStatus(422);
        $this->assertDatabaseHas('faqs', ['id' => $theirs->id]);
    }

    public function test_history_from_before_the_move_can_still_restore_a_deleted_question(): void
    {
        $faq = $this->faq(['question' => 'Dress code?']);
        $this->actingAs($this->admin, 'sanctum')->deleteJson("/api/faqs/{$faq->id}")->assertOk();
        \Illuminate\Support\Facades\DB::table('revisions')->where('subject_type', Faq::class)->update(['subject_type' => 'App\\Models\\Faq']);

        (require database_path('migrations/2026_11_26_000001_move_faqs_to_the_kit.php'))->up();

        $deletion = \App\Models\Revision::where('module', 'faqs')->where('action', 'deleted')->firstOrFail();
        $this->assertSame(Faq::class, $deletion->subject_type);
        $this->assertSame('Dress code?', $deletion->restoreVersion()->question);
    }
}
