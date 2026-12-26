<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * A reminder to RSVP goes by email or on WhatsApp: the guest's own address
 * or number (encrypted) and which it is, under names that fit both.
 */
return new class extends Migration
{
    private const NAMES = [
        'whatsapp_number' => 'reminder_contact',
        'whatsapp_agreed_at' => 'reminder_agreed_at',
        'whatsapp_reminded_at' => 'reminder_sent_at',
    ];

    public function up(): void
    {
        Schema::table('guests', function (Blueprint $table) {
            foreach (self::NAMES as $old => $new) {
                $table->renameColumn($old, $new);
            }
        });
        Schema::table('guests', fn (Blueprint $table) => $table->string('reminder_via', 10)->nullable());
        DB::table('guests')->whereNotNull('reminder_contact')->update(['reminder_via' => 'whatsapp']);
    }

    public function down(): void
    {
        // An email address isn't a number to write to.
        DB::table('guests')->where('reminder_via', 'email')->update(['reminder_contact' => null, 'reminder_agreed_at' => null]);
        Schema::table('guests', fn (Blueprint $table) => $table->dropColumn('reminder_via'));
        Schema::table('guests', function (Blueprint $table) {
            foreach (self::NAMES as $old => $new) {
                $table->renameColumn($new, $old);
            }
        });
    }
};
