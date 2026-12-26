<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Contracts and what follows from them (plan Phase 2): a contract's value,
 * hours and rules; the payment schedule it sets (stages); money a vendor
 * holds that isn't against a bill yet (credits); and clashes Naoa found
 * between documents for a person to check (conflicts). To-dos remember the
 * stage or contract deadline they came from so their dates can follow the
 * wedding date.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('contracts', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('wedding_id')->nullable()->index();
            $table->foreignId('vendor_id')->nullable()->constrained('vendors')->nullOnDelete();
            $table->foreignId('budget_item_id')->nullable()->constrained('budget_items')->cascadeOnDelete();
            $table->foreignId('document_id')->nullable()->constrained('documents')->nullOnDelete();
            $table->decimal('value', 12, 2)->nullable();
            $table->char('currency', 3)->default('KES');
            $table->boolean('signed')->default(false);
            $table->date('event_date')->nullable();
            $table->boolean('follows_wedding_date')->default(true);
            $table->time('service_start')->nullable();
            $table->time('service_end')->nullable();
            $table->time('music_off_by')->nullable();
            $table->json('deadlines')->nullable();
            $table->timestamps();
        });

        Schema::create('payment_stages', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('wedding_id')->nullable()->index();
            $table->foreignId('contract_id')->constrained('contracts')->cascadeOnDelete();
            $table->foreignId('budget_item_id')->constrained('budget_items')->cascadeOnDelete();
            $table->string('label');
            $table->decimal('percent', 6, 2)->nullable();
            $table->decimal('amount', 12, 2);
            $table->string('due_rule', 20)->default('on_signing');
            $table->integer('due_offset_days')->nullable();
            $table->date('due_date')->nullable();
            $table->boolean('refundable')->default(false);
            $table->integer('order')->default(0);
            $table->timestamps();
        });

        Schema::create('vendor_credits', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('wedding_id')->nullable()->index();
            $table->foreignId('vendor_id')->constrained('vendors')->cascadeOnDelete();
            $table->foreignId('document_id')->nullable()->constrained('documents')->nullOnDelete();
            $table->decimal('amount', 12, 2);
            $table->date('paid_on')->nullable();
            $table->string('method', 20)->default('other');
            $table->string('reference', 100)->nullable();
            $table->foreignId('budget_payment_id')->nullable()->constrained('budget_payments')->nullOnDelete();
            $table->timestamp('applied_at')->nullable();
            $table->timestamps();
        });

        Schema::create('conflicts', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('wedding_id')->nullable()->index();
            $table->string('key', 120);
            $table->string('kind', 40);
            $table->string('title');
            $table->text('message');
            $table->json('sources')->nullable();
            $table->foreignId('budget_item_id')->nullable()->constrained('budget_items')->cascadeOnDelete();
            $table->string('status', 20)->default('open')->index();
            $table->timestamps();
            $table->unique(['wedding_id', 'key']);
        });

        Schema::table('bills', function (Blueprint $table) {
            $table->json('terms')->nullable()->after('balance');
        });

        Schema::table('tasks', function (Blueprint $table) {
            $table->foreignId('payment_stage_id')->nullable()->after('budget_item_id')->constrained('payment_stages')->nullOnDelete();
            $table->foreignId('contract_id')->nullable()->after('payment_stage_id')->constrained('contracts')->nullOnDelete();
            $table->string('due_rule', 20)->nullable()->after('contract_id');
            $table->integer('due_offset_days')->nullable()->after('due_rule');
        });
    }

    public function down(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            $table->dropConstrainedForeignId('payment_stage_id');
            $table->dropConstrainedForeignId('contract_id');
            $table->dropColumn(['due_rule', 'due_offset_days']);
        });
        Schema::table('bills', function (Blueprint $table) {
            $table->dropColumn('terms');
        });
        Schema::dropIfExists('conflicts');
        Schema::dropIfExists('vendor_credits');
        Schema::dropIfExists('payment_stages');
        Schema::dropIfExists('contracts');
    }
};
