<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Budget and to-dos, both per wedding: budget lines (what each thing is
 * expected to cost and what it actually costs), the payments made against
 * them, and a to-do list whose items can send a reminder.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('budget_items', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('wedding_id')->nullable()->index();
            $table->string('category', 40)->default('other');
            $table->string('name');
            $table->string('vendor')->nullable();
            $table->string('vendor_phone', 50)->nullable();
            $table->decimal('estimated', 12, 2)->default(0);
            $table->decimal('actual', 12, 2)->nullable();
            $table->date('due_date')->nullable();
            $table->text('notes')->nullable();
            $table->integer('order')->default(0);
            $table->timestamps();
        });

        Schema::create('budget_payments', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('wedding_id')->nullable()->index();
            $table->foreignId('budget_item_id')->constrained('budget_items')->cascadeOnDelete();
            $table->decimal('amount', 12, 2);
            $table->date('paid_on');
            $table->string('method', 20)->default('mpesa');
            $table->string('reference', 100)->nullable();
            $table->string('note')->nullable();
            $table->timestamps();
        });

        Schema::create('tasks', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('wedding_id')->nullable()->index();
            $table->string('title');
            $table->text('notes')->nullable();
            $table->string('category', 40)->default('general');
            $table->string('priority', 10)->default('normal');
            $table->date('due_date')->nullable();
            $table->timestamp('remind_at')->nullable()->index();
            $table->timestamp('reminded_at')->nullable();
            $table->foreignId('assigned_to')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('completed_at')->nullable();
            $table->foreignId('completed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('budget_item_id')->nullable()->constrained('budget_items')->nullOnDelete();
            $table->integer('order')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tasks');
        Schema::dropIfExists('budget_payments');
        Schema::dropIfExists('budget_items');
    }
};
