<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

/**
 * Every wedding-owned row gets a wedding_id. Data that exists already (a
 * database carried over from the single-wedding app) is moved into one
 * default wedding, and every existing user joins it with the role they had.
 * Keys that were unique site-wide become unique per wedding.
 */
return new class extends Migration
{
    /** Tables whose rows belong to one wedding. */
    public const TABLES = [
        'guests', 'invitations', 'events', 'schedule_items', 'live_updates', 'gifts', 'gift_claims',
        'settings', 'tables', 'gallery_items', 'page_contents', 'song_requests', 'guestbook_entries',
        'polaroid_images', 'faqs', 'enquiries', 'guest_travel_details', 'emergency_numbers',
        'revisions', 'admin_module_visits', 'notifications',
    ];

    public function up(): void
    {
        foreach (self::TABLES as $name) {
            if (Schema::hasTable($name) && ! Schema::hasColumn($name, 'wedding_id')) {
                Schema::table($name, fn (Blueprint $table) => $table->unsignedBigInteger('wedding_id')->nullable()->index());
            }
        }

        $this->adoptExistingData();

        $this->swapUnique('settings', ['key'], ['wedding_id', 'key']);
        $this->swapUnique('page_contents', ['section_key'], ['wedding_id', 'section_key']);
        $this->swapUnique('guests', ['email'], ['wedding_id', 'email']);
        $this->swapUnique('admin_module_visits', ['user_id', 'module'], ['wedding_id', 'user_id', 'module']);
    }

    public function down(): void
    {
        $this->swapUnique('admin_module_visits', ['wedding_id', 'user_id', 'module'], ['user_id', 'module']);
        $this->swapUnique('guests', ['wedding_id', 'email'], ['email']);
        $this->swapUnique('page_contents', ['wedding_id', 'section_key'], ['section_key']);
        $this->swapUnique('settings', ['wedding_id', 'key'], ['key']);

        foreach (self::TABLES as $name) {
            if (Schema::hasTable($name) && Schema::hasColumn($name, 'wedding_id')) {
                if (Schema::hasIndex($name, ['wedding_id'])) {
                    Schema::table($name, fn (Blueprint $table) => $table->dropIndex(['wedding_id']));
                }
                Schema::table($name, fn (Blueprint $table) => $table->dropColumn('wedding_id'));
            }
        }
    }

    /** Move a carried-over single-wedding database into one default wedding. */
    private function adoptExistingData(): void
    {
        // A carried-over app always has its people; a brand-new database (only
        // rows that earlier data migrations seeded) gets no made-up wedding.
        if (! DB::table('users')->exists()) {
            return;
        }

        $setting = fn ($key) => Schema::hasTable('settings') ? DB::table('settings')->where('key', $key)->value('value') : null;
        $names = array_filter([$setting('bride_name'), $setting('groom_name')]);
        $name = $names ? implode(' & ', $names) : 'My wedding';
        $date = $setting('wedding_date');

        $weddingId = DB::table('weddings')->orderBy('id')->value('id');
        if (! $weddingId) {
            $accountId = DB::table('accounts')->insertGetId(['name' => $name, 'type' => 'couple', 'created_at' => now(), 'updated_at' => now()]);
            $weddingId = DB::table('weddings')->insertGetId([
                'account_id' => $accountId,
                'name' => $name,
                'slug' => $this->uniqueSlug($name),
                'event_date' => $date && strtotime($date) ? date('Y-m-d', strtotime($date)) : null,
                'status' => 'active',
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
        $accountId = DB::table('weddings')->where('id', $weddingId)->value('account_id');

        foreach (self::TABLES as $t) {
            if (Schema::hasTable($t)) {
                DB::table($t)->whereNull('wedding_id')->update(['wedding_id' => $weddingId]);
            }
        }

        foreach (DB::table('users')->get(['id', 'role']) as $user) {
            $role = in_array($user->role ?? null, ['owner', 'editor', 'viewer'], true) ? $user->role : 'editor';
            DB::table('wedding_user')->insertOrIgnore([
                'wedding_id' => $weddingId, 'user_id' => $user->id, 'role' => $role, 'created_at' => now(), 'updated_at' => now(),
            ]);
            if ($role === 'owner') {
                DB::table('account_user')->insertOrIgnore([
                    'account_id' => $accountId, 'user_id' => $user->id, 'role' => 'owner', 'created_at' => now(), 'updated_at' => now(),
                ]);
            }
        }
    }

    private function uniqueSlug(string $name): string
    {
        $base = Str::slug($name) ?: 'wedding';
        $slug = $base;
        for ($i = 2; DB::table('weddings')->where('slug', $slug)->exists(); $i++) {
            $slug = "{$base}-{$i}";
        }

        return $slug;
    }

    private function swapUnique(string $table, array $from, array $to): void
    {
        if (! Schema::hasTable($table)) {
            return;
        }
        if (Schema::hasIndex($table, $from, 'unique')) {
            Schema::table($table, fn (Blueprint $t) => $t->dropUnique($from));
        }
        if (! Schema::hasIndex($table, $to, 'unique')) {
            Schema::table($table, fn (Blueprint $t) => $t->unique($to));
        }
    }
};
