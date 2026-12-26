<?php

namespace Tests\Feature;

use App\Models\BudgetItem;
use App\Models\User;
use App\Models\Wedding;
use App\Tenancy\CurrentWedding;
use Illuminate\Support\Carbon;
use Tests\TestCase;

class BudgetTest extends TestCase
{
    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        $this->owner = User::factory()->create();
    }

    private function budget(): array
    {
        return $this->actingAs($this->owner, 'sanctum')->getJson('/api/budget')->assertOk()->json('data');
    }

    public function test_items_payments_and_totals(): void
    {
        $this->actingAs($this->owner, 'sanctum')->putJson('/api/budget', ['total' => 1000000])->assertOk();

        $venue = $this->actingAs($this->owner, 'sanctum')->postJson('/api/budget/items', [
            'name' => 'Venue hire', 'category' => 'venue', 'estimated' => 300000, 'actual' => 350000, 'vendor' => 'Garden Pavilion',
        ])->assertCreated()->json('data');
        $this->actingAs($this->owner, 'sanctum')->postJson('/api/budget/items', [
            'name' => 'Ruracio goats and gifts', 'category' => 'traditional', 'estimated' => 200000,
        ])->assertCreated();

        $this->actingAs($this->owner, 'sanctum')->postJson("/api/budget/items/{$venue['id']}/payments", [
            'amount' => 100000, 'paid_on' => '2026-08-01', 'method' => 'mpesa', 'reference' => 'QX12AB',
        ])->assertCreated();

        $data = $this->budget();
        $totals = $data['summary']['totals'];
        $this->assertSame(500000, (int) $totals['estimated']);
        $this->assertSame(550000, (int) $totals['committed']); // the agreed price replaces the estimate
        $this->assertSame(100000, (int) $totals['paid']);
        $this->assertSame(450000, (int) $totals['balance']);
        $this->assertSame(450000, (int) $totals['remaining']);
        $this->assertSame('venue', $data['summary']['by_category'][0]['category']);
        $this->assertSame([['month' => '2026-08', 'paid' => 100000, 'cumulative' => 100000]], array_map(fn ($m) => array_map(fn ($v) => is_float($v) ? (int) $v : $v, $m), $data['summary']['monthly']));

        $titles = array_column($data['summary']['insights'], 'title');
        $this->assertContains('Venue hire is over its estimate', $titles);
        $this->assertContains('Room in the budget', $titles);
    }

    public function test_insights_warn_about_overspending_and_overdue_payments(): void
    {
        Carbon::setTestNow('2026-09-01');
        $this->actingAs($this->owner, 'sanctum')->putJson('/api/budget', ['total' => 100000]);
        BudgetItem::factory()->create(['name' => 'Catering', 'category' => 'catering', 'estimated' => 150000, 'due_date' => '2026-08-20']);

        $insights = collect($this->budget()['summary']['insights']);
        $this->assertSame('warning', $insights->firstWhere('title', 'Over budget')['tone']);
        $this->assertNotNull($insights->firstWhere('title', 'A payment is overdue'));
        Carbon::setTestNow();
    }

    public function test_deleting_an_item_removes_its_payments(): void
    {
        $item = BudgetItem::factory()->create();
        $item->payments()->create(['amount' => 500, 'paid_on' => '2026-07-01', 'method' => 'cash']);

        $this->actingAs($this->owner, 'sanctum')->deleteJson("/api/budget/items/{$item->id}")->assertOk();
        $this->assertDatabaseCount('budget_payments', 0);
    }

    public function test_viewers_can_look_but_not_change(): void
    {
        $viewer = User::factory()->viewer()->create();
        $this->actingAs($viewer, 'sanctum')->getJson('/api/budget')->assertOk();
        $this->actingAs($viewer, 'sanctum')->postJson('/api/budget/items', ['name' => 'X', 'category' => 'other', 'estimated' => 1])->assertForbidden();
    }

    public function test_another_weddings_budget_is_out_of_reach(): void
    {
        $other = Wedding::factory()->create();
        CurrentWedding::set($other);
        $theirs = BudgetItem::factory()->create(['name' => 'Their venue']);
        CurrentWedding::set($this->wedding);

        $this->assertSame([], $this->budget()['items']);
        $this->actingAs($this->owner, 'sanctum')->putJson("/api/budget/items/{$theirs->id}", ['name' => 'Mine now', 'category' => 'venue', 'estimated' => 1])->assertNotFound();
    }
}
