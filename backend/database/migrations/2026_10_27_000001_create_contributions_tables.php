<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * What people add to the traditions guide: notes on a community's customs
 * (or a community we haven't covered), with up/down votes and flags. They
 * belong to Naoa, not to a wedding. Contributors are shown by first name
 * only; user ids are plain columns, tidied when a user is deleted (User).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('contributions', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('user_id')->nullable()->index();
            $table->string('tradition_slug', 40)->nullable()->index();
            $table->string('community_name', 100)->nullable()->index();
            $table->string('stage_key', 80)->nullable();
            $table->string('kind', 20);
            $table->text('body');
            $table->string('source_url', 500)->nullable();
            $table->string('display_name', 60)->nullable();
            $table->string('status', 20)->default('visible')->index();
            $table->unsignedInteger('upvotes')->default(0);
            $table->unsignedInteger('downvotes')->default(0);
            $table->unsignedInteger('flags_count')->default(0);
            $table->unsignedBigInteger('moderated_by')->nullable();
            $table->timestamp('moderated_at')->nullable();
            $table->text('moderation_note')->nullable();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('contribution_votes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('contribution_id')->constrained()->cascadeOnDelete();
            $table->unsignedBigInteger('user_id')->nullable()->index();
            $table->tinyInteger('value');
            $table->timestamps();
            $table->unique(['contribution_id', 'user_id']);
        });

        Schema::create('contribution_flags', function (Blueprint $table) {
            $table->id();
            $table->foreignId('contribution_id')->constrained()->cascadeOnDelete();
            $table->unsignedBigInteger('user_id')->nullable()->index();
            $table->string('reason', 30);
            $table->string('note', 500)->nullable();
            $table->timestamps();
            $table->unique(['contribution_id', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('contribution_flags');
        Schema::dropIfExists('contribution_votes');
        Schema::dropIfExists('contributions');
    }
};
