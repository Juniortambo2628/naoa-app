<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * A wedding's guest site is private until its owners publish it. Weddings
 * that exist already were live sites, so they start published.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('weddings', 'published_at')) {
            Schema::table('weddings', fn (Blueprint $table) => $table->timestamp('published_at')->nullable());
            DB::table('weddings')->update(['published_at' => now()]);
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('weddings', 'published_at')) {
            Schema::table('weddings', fn (Blueprint $table) => $table->dropColumn('published_at'));
        }
    }
};
