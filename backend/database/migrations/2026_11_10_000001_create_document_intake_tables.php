<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Document intake (plan Phase 1): files couples and planners upload, what
 * Naoa read from them, the vendors they come from, and the bills they
 * describe. A bill can be revised (a newer invoice from the same vendor for
 * the same thing replaces the older one) and budget lines and payments now
 * remember which vendor, bill and document they came from.
 */
return new class extends Migration
{
    public function up(): void
    {
        // The wedding's own address book of vendors (storefront listings come later).
        Schema::create('vendors', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('wedding_id')->nullable()->index();
            $table->string('name');
            $table->string('phone', 50)->nullable();
            $table->string('email')->nullable();
            $table->string('kra_pin', 20)->nullable();
            $table->json('payment_methods')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        Schema::create('documents', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('wedding_id')->nullable()->index();
            $table->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('disk', 20)->default('local');
            $table->string('path');
            $table->string('original_name');
            $table->string('mime', 100);
            $table->unsignedBigInteger('size');
            $table->char('sha256', 64)->index();
            $table->string('kind', 20)->nullable();
            $table->string('status', 20)->default('queued')->index();
            $table->string('stage', 20)->default('uploaded');
            $table->json('stage_log')->nullable();
            $table->foreignId('duplicate_of_id')->nullable()->constrained('documents')->nullOnDelete();
            $table->string('error')->nullable();
            $table->timestamp('confirmed_at')->nullable();
            $table->foreignId('confirmed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('document_extractions', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('wedding_id')->nullable()->index();
            $table->foreignId('document_id')->constrained('documents')->cascadeOnDelete();
            $table->json('fields');
            $table->json('checks')->nullable();
            $table->json('matches')->nullable();
            $table->string('reader', 60)->nullable();
            $table->timestamps();
        });

        Schema::create('bills', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('wedding_id')->nullable()->index();
            $table->foreignId('vendor_id')->nullable()->constrained('vendors')->nullOnDelete();
            $table->foreignId('budget_item_id')->nullable()->constrained('budget_items')->nullOnDelete();
            $table->foreignId('document_id')->nullable()->constrained('documents')->nullOnDelete();
            $table->foreignId('version_of_id')->nullable()->constrained('bills')->nullOnDelete();
            $table->string('kind', 20)->default('invoice');
            $table->string('status', 20)->default('current')->index();
            $table->string('number', 60)->nullable();
            $table->date('issued_on')->nullable();
            $table->date('due_on')->nullable();
            $table->char('currency', 3)->default('KES');
            $table->decimal('total', 12, 2)->default(0);
            $table->decimal('deposit_paid', 12, 2)->default(0);
            $table->decimal('balance', 12, 2)->default(0);
            $table->timestamps();
        });

        Schema::create('bill_lines', function (Blueprint $table) {
            $table->id();
            $table->foreignId('bill_id')->constrained('bills')->cascadeOnDelete();
            $table->string('description');
            $table->decimal('quantity', 12, 3)->nullable();
            $table->decimal('unit_price', 12, 2)->nullable();
            $table->decimal('amount', 12, 2);
            $table->boolean('included')->default(false);
            $table->integer('order')->default(0);
        });

        Schema::table('budget_items', function (Blueprint $table) {
            $table->foreignId('vendor_id')->nullable()->after('vendor_phone')->constrained('vendors')->nullOnDelete();
        });

        Schema::table('budget_payments', function (Blueprint $table) {
            $table->string('source', 20)->default('manual')->after('note');
            $table->foreignId('document_id')->nullable()->after('source')->constrained('documents')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('budget_payments', function (Blueprint $table) {
            $table->dropConstrainedForeignId('document_id');
            $table->dropColumn('source');
        });
        Schema::table('budget_items', function (Blueprint $table) {
            $table->dropConstrainedForeignId('vendor_id');
        });
        Schema::dropIfExists('bill_lines');
        Schema::dropIfExists('bills');
        Schema::dropIfExists('document_extractions');
        Schema::dropIfExists('documents');
        Schema::dropIfExists('vendors');
    }
};
