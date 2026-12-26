<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * FAQs move onto the OKJT kit (Okjt\Kit\Content\Faq). The kit keeps several
 * lists apart by `group` (one per page); Naoa has one list per wedding, so
 * every existing question stays ungrouped. The version history names each
 * record by its class, so FAQ history rows are renamed to the kit's class:
 * otherwise a question deleted before the move could no longer be restored.
 */
return new class extends Migration
{
    private const OLD = 'App\\Models\\Faq';

    private const NEW = 'Okjt\\Kit\\Content\\Faq';

    public function up(): void
    {
        if (! Schema::hasColumn('faqs', 'group')) {
            Schema::table('faqs', fn (Blueprint $table) => $table->string('group', 60)->nullable()->index());
        }
        if (Schema::hasTable('revisions')) {
            DB::table('revisions')->where('subject_type', self::OLD)->update(['subject_type' => self::NEW]);
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('revisions')) {
            DB::table('revisions')->where('subject_type', self::NEW)->update(['subject_type' => self::OLD]);
        }
        if (Schema::hasColumn('faqs', 'group')) {
            Schema::table('faqs', function (Blueprint $table) {
                $table->dropIndex(['group']);
                $table->dropColumn('group');
            });
        }
    }
};
