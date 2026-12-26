<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Guest photos (plan §4.10, research L6): the uploader confirms the people
 * shown are happy for it to be shared; photos showing children stay hidden
 * until the couple approves them; anyone can ask for a photo of them or
 * their child to be taken down, which hides it at once and is settled
 * within 14 days.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('gallery_items', function (Blueprint $table) {
            $table->boolean('shows_children')->default(false);
            $table->timestamp('consent_at')->nullable();
            $table->string('hidden_reason', 30)->nullable();
            $table->timestamp('approved_at')->nullable();
        });

        Schema::create('photo_removal_requests', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('wedding_id')->nullable()->index();
            $table->foreignId('gallery_item_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name');
            $table->string('contact')->nullable();
            $table->string('relation', 10);
            $table->text('reason')->nullable();
            $table->string('status', 20)->default('open')->index();
            $table->timestamp('due_at');
            $table->timestamp('resolved_at')->nullable();
            $table->foreignId('resolved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->text('outcome')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('photo_removal_requests');
        Schema::table('gallery_items', fn (Blueprint $table) => $table->dropColumn(['shows_children', 'consent_at', 'hidden_reason', 'approved_at']));
    }
};
