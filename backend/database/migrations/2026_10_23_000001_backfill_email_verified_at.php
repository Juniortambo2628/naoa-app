<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Everyone who already had an account keeps access: backfill verified so
 * enabling email verification doesn't lock out existing users.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::table('users')
            ->whereNull('email_verified_at')
            ->update(['email_verified_at' => now()]);
    }

    public function down(): void
    {
        // Irreversible on purpose — we can't tell backfilled users from real verifications.
    }
};
