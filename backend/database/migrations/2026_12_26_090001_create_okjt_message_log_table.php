<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** The OKJT kit's message log (Okjt\Kit\Messaging\MessageLog): each WhatsApp reminder sent, failed or skipped. */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('okjt_message_log')) {
            return;
        }
        Schema::create('okjt_message_log', function (Blueprint $table) {
            $table->id();
            $table->string('channel', 20)->index();
            $table->string('recipient', 255);
            $table->string('event', 60)->nullable()->index();
            $table->nullableMorphs('subject');
            $table->text('body')->nullable();
            $table->string('status', 20)->index();
            $table->string('provider_message_id', 120)->nullable();
            $table->text('error')->nullable();
            $table->timestamps();
            $table->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('okjt_message_log');
    }
};
