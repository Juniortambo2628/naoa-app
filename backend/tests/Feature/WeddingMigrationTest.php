<?php

namespace Tests\Feature;

use App\Tenancy\CurrentWedding;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class WeddingMigrationTest extends TestCase
{
    /** A database from the single-wedding app becomes one wedding, with everyone in it. */
    public function test_existing_data_moves_into_one_default_wedding(): void
    {
        CurrentWedding::set(null);
        $migration = require database_path('migrations/2026_10_16_000002_add_wedding_id_to_wedding_data.php');
        $migration->down();
        DB::table('wedding_user')->delete();
        DB::table('weddings')->delete();

        DB::table('settings')->insert([['key' => 'bride_name', 'value' => 'Amina'], ['key' => 'groom_name', 'value' => 'Tom Reed'], ['key' => 'wedding_date', 'value' => '2026-12-12']]);
        DB::table('guests')->insert(['name' => 'Old Guest', 'unique_code' => 'OLDGUEST', 'created_at' => now(), 'updated_at' => now()]);
        $owner = DB::table('users')->insertGetId(['name' => 'Owner', 'email' => 'o@example.com', 'password' => 'x', 'role' => 'owner']);
        $viewer = DB::table('users')->insertGetId(['name' => 'Viewer', 'email' => 'v@example.com', 'password' => 'x', 'role' => 'viewer']);

        $migration->up();

        $wedding = DB::table('weddings')->sole();
        $this->assertSame('Amina & Tom Reed', $wedding->name);
        $this->assertSame('amina-tom-reed', $wedding->slug);
        $this->assertSame($wedding->id, (int) DB::table('guests')->where('unique_code', 'OLDGUEST')->value('wedding_id'));
        $this->assertSame(0, DB::table('settings')->whereNull('wedding_id')->count());
        $this->assertSame('owner', DB::table('wedding_user')->where('user_id', $owner)->value('role'));
        $this->assertSame('viewer', DB::table('wedding_user')->where('user_id', $viewer)->value('role'));

        // Running again changes nothing.
        $migration->up();
        $this->assertSame(1, DB::table('weddings')->count());
    }

    public function test_a_brand_new_database_gets_no_made_up_wedding(): void
    {
        CurrentWedding::set(null);
        $migration = require database_path('migrations/2026_10_16_000002_add_wedding_id_to_wedding_data.php');
        $migration->down();
        DB::table('wedding_user')->delete();
        DB::table('weddings')->delete();
        DB::table('users')->delete();
        DB::table('page_contents')->insert(['section_key' => 'seeded_by_a_migration', 'content' => '{}']);

        $migration->up();

        $this->assertSame(0, DB::table('weddings')->count());
    }
}
