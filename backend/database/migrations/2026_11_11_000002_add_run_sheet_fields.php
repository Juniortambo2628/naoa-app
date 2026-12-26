<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Phase 4 part 2: an event's schedule items become its run-sheet. Each slot
 * has a kind (programme slots are what guests see; set-up, breakdown and
 * behind-the-scenes slots aren't), an owner from the wedding team and a
 * vendor. Run-sheet clashes are conflicts tied to their event.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('schedule_items', function (Blueprint $table) {
            $table->string('kind', 20)->default('programme')->after('type');
            $table->foreignId('wedding_role_id')->nullable()->after('kind')->constrained('wedding_roles')->nullOnDelete();
            $table->foreignId('vendor_id')->nullable()->after('wedding_role_id')->constrained('vendors')->nullOnDelete();
        });
        Schema::table('conflicts', function (Blueprint $table) {
            $table->foreignId('event_id')->nullable()->after('budget_item_id')->constrained('events')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('conflicts', function (Blueprint $table) {
            $table->dropConstrainedForeignId('event_id');
        });
        Schema::table('schedule_items', function (Blueprint $table) {
            $table->dropConstrainedForeignId('vendor_id');
            $table->dropConstrainedForeignId('wedding_role_id');
            $table->dropColumn('kind');
        });
    }
};
