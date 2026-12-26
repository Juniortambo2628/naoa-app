<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Privacy and retention (plan §4.11): when each wedding's guest data and
 * financial records were cleared, uploaded files deleted while keeping what
 * was read from them, and people's requests to delete their data.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('weddings', function (Blueprint $table) {
            $table->timestamp('retention_warned_at')->nullable();
            $table->timestamp('guest_data_purged_at')->nullable();
            $table->timestamp('financial_purged_at')->nullable();
        });

        Schema::table('documents', function (Blueprint $table) {
            $table->timestamp('file_deleted_at')->nullable();
        });

        Schema::create('erasure_requests', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('wedding_id')->nullable()->index();
            $table->foreignId('guest_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name');
            $table->string('email')->nullable();
            $table->string('phone', 50)->nullable();
            $table->text('details')->nullable();
            $table->string('status', 20)->default('received')->index();
            $table->timestamp('due_at');
            $table->timestamp('completed_at')->nullable();
            $table->foreignId('handled_by')->nullable()->constrained('users')->nullOnDelete();
            $table->text('outcome')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('erasure_requests');
        Schema::table('documents', fn (Blueprint $table) => $table->dropColumn('file_deleted_at'));
        Schema::table('weddings', fn (Blueprint $table) => $table->dropColumn(['retention_warned_at', 'guest_data_purged_at', 'financial_purged_at']));
    }
};
