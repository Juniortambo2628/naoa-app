<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Planner teams: an account's staff work on all its weddings (future ones
 * too) or on chosen ones, with a role. And events get a type: today only
 * weddings, so other kinds can follow without reshaping the data.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('account_user', 'all_weddings')) {
            Schema::table('account_user', function (Blueprint $table) {
                $table->boolean('all_weddings')->default(false);
                $table->string('wedding_role', 20)->default('editor'); // their role in the account's weddings
            });
        }
        if (! Schema::hasColumn('weddings', 'event_type')) {
            Schema::table('weddings', fn (Blueprint $table) => $table->string('event_type', 30)->default('wedding'));
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('weddings', 'event_type')) {
            Schema::table('weddings', fn (Blueprint $table) => $table->dropColumn('event_type'));
        }
        if (Schema::hasColumn('account_user', 'all_weddings')) {
            Schema::table('account_user', fn (Blueprint $table) => $table->dropColumn(['all_weddings', 'wedding_role']));
        }
    }
};
