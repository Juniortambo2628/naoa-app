<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Phase 4: who does what at the wedding (the Wedding Team page and key
 * persons are built from wedding_roles), and the suggestions engine's
 * record of what it has suggested, so nothing is suggested twice.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('wedding_roles', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('wedding_id')->nullable()->index();
            $table->foreignId('guest_id')->constrained()->cascadeOnDelete();
            $table->foreignId('event_id')->nullable()->constrained()->nullOnDelete();
            $table->string('role', 40);
            $table->string('side', 10)->nullable(); // bride | groom
            $table->string('title', 80)->nullable(); // "Maid of honour", "Treasurer", a custom role's name
            $table->text('notes')->nullable();
            $table->integer('order')->default(0);
            $table->timestamps();
        });

        Schema::create('suggestions', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('wedding_id')->nullable()->index();
            $table->string('rule', 60);
            $table->string('subject_key', 120);
            $table->string('title');
            $table->text('detail')->nullable();
            $table->json('tasks');
            $table->boolean('automatic')->default(false);
            $table->string('status', 20)->default('pending'); // pending | accepted | dismissed
            $table->foreignId('decided_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('decided_at')->nullable();
            $table->timestamps();
            $table->unique(['wedding_id', 'rule', 'subject_key']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('suggestions');
        Schema::dropIfExists('wedding_roles');
    }
};
