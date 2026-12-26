<?php

namespace Tests\Feature;

use App\Models\Wedding;
use App\Tenancy\CurrentWedding;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * Weddings made before events had guests of their own keep every answer,
 * count and export: they get a main event with all their guests invited,
 * and rolling back leaves the old schema with the old data.
 */
class PerEventGuestsMigrationTest extends TestCase
{
    private object $migration;

    protected function setUp(): void
    {
        parent::setUp();
        CurrentWedding::set(null);
        $this->migration = require database_path('migrations/2026_10_26_000001_create_per_event_guests.php');
        $this->migration->down();
    }

    private function guest(int $weddingId, string $name, string $status): int
    {
        return DB::table('guests')->insertGetId([
            'wedding_id' => $weddingId, 'name' => $name, 'unique_code' => strtoupper(substr(md5($name), 0, 8)),
            'rsvp_status' => $status, 'created_at' => now(), 'updated_at' => now(),
        ]);
    }

    public function test_every_wedding_gets_a_main_event_with_all_its_guests(): void
    {
        $withEvents = $this->wedding->id;
        DB::table('events')->insert([
            ['wedding_id' => $withEvents, 'name' => 'Reception', 'event_date' => '2026-12-13', 'event_time' => '18:00', 'venue' => 'Hall', 'created_at' => now(), 'updated_at' => now()],
            ['wedding_id' => $withEvents, 'name' => 'Ceremony', 'event_date' => '2026-12-12', 'event_time' => '10:00', 'venue' => 'Church', 'created_at' => now(), 'updated_at' => now()],
        ]);
        $this->guest($withEvents, 'Amina', 'confirmed');
        $this->guest($withEvents, 'Brian', 'declined');
        $this->guest($withEvents, 'Chebet', 'pending');
        $bare = Wedding::factory()->create(['event_date' => '2027-01-09'])->id;
        $this->guest($bare, 'Dalmas', 'confirmed');

        $statusesBefore = DB::table('guests')->orderBy('id')->pluck('rsvp_status', 'id')->all();

        $this->migration->up();

        // The earliest event becomes the main one; a wedding without events gets a "Wedding day".
        $this->assertSame('Ceremony', DB::table('events')->where('wedding_id', $withEvents)->where('is_main', true)->value('name'));
        $made = DB::table('events')->where('wedding_id', $bare)->sole();
        $this->assertTrue((bool) $made->is_main);
        $this->assertSame('Wedding day', $made->name);
        $this->assertSame('2027-01-09', substr($made->event_date, 0, 10));
        $this->assertSame('public', $made->visibility);

        // Every guest is invited to their wedding's main event, and nothing else changed.
        foreach (DB::table('guests')->get() as $guest) {
            $main = DB::table('events')->where('wedding_id', $guest->wedding_id)->where('is_main', true)->value('id');
            $this->assertSame(1, DB::table('event_guest')->where('guest_id', $guest->id)->where('event_id', $main)->count());
        }
        $this->assertSame(4, DB::table('event_guest')->count());
        $this->assertSame($statusesBefore, DB::table('guests')->orderBy('id')->pluck('rsvp_status', 'id')->all());
        $this->assertSame(1, DB::table('events')->where('wedding_id', $withEvents)->where('is_main', true)->count());

        // Rolling back drops the new tables and the events the old schema can't hold.
        $this->migration->down();
        $this->assertFalse(DB::getSchemaBuilder()->hasTable('event_guest'));
        $this->assertFalse(DB::getSchemaBuilder()->hasColumn('events', 'is_main'));
        $this->assertSame(0, DB::table('events')->where('wedding_id', $bare)->count());
        $this->assertSame(['Ceremony', 'Reception'], DB::table('events')->where('wedding_id', $withEvents)->orderBy('name')->pluck('name')->all());
        $this->assertSame($statusesBefore, DB::table('guests')->orderBy('id')->pluck('rsvp_status', 'id')->all());

        $this->migration->up(); // and back up, for the rest of the suite
    }
}
