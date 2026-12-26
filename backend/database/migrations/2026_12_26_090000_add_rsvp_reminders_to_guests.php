<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** A guest's own WhatsApp number (encrypted) and their yes to one reminder to RSVP; when it went. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('guests', function (Blueprint $table) {
            $table->text('whatsapp_number')->nullable();
            $table->timestamp('whatsapp_agreed_at')->nullable()->index();
            $table->timestamp('whatsapp_reminded_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('guests', function (Blueprint $table) {
            $table->dropIndex(['whatsapp_agreed_at']);
            $table->dropColumn(['whatsapp_number', 'whatsapp_agreed_at', 'whatsapp_reminded_at']);
        });
    }
};
