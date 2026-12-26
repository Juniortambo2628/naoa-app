<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Phase 7 groundwork (plan §4.5, payment Level 1, GATED and off by default):
 * a storefront's own M-Pesa shortcode for STK Push, with its go-live
 * approval by the shortcode's Business Administrator, and a record of each
 * push Naoa starts and the result Safaricom sends back. A successful push
 * becomes an ordinary budget payment with source "api".
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('storefronts', function (Blueprint $table) {
            $table->string('stk_shortcode', 20)->nullable()->after('payment_methods');
            $table->string('stk_shortcode_type', 10)->nullable()->after('stk_shortcode');
            $table->text('stk_passkey')->nullable()->after('stk_shortcode_type');
            $table->string('stk_status', 20)->default('none')->after('stk_passkey');
            $table->timestamp('stk_live_at')->nullable()->after('stk_status');
        });

        Schema::create('stk_requests', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('wedding_id')->nullable()->index();
            $table->foreignId('budget_item_id')->constrained()->cascadeOnDelete();
            $table->foreignId('payment_stage_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('storefront_id')->constrained()->cascadeOnDelete();
            $table->foreignId('requested_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('phone', 20);
            $table->decimal('amount', 12, 2);
            $table->string('account_reference', 20);
            $table->string('callback_token', 64)->unique();
            $table->string('merchant_request_id', 100)->nullable();
            $table->string('checkout_request_id', 100)->nullable()->unique();
            $table->string('status', 20)->default('pending')->index();
            $table->integer('result_code')->nullable();
            $table->string('result_desc')->nullable();
            $table->string('mpesa_receipt', 30)->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->foreignId('budget_payment_id')->nullable()->constrained()->nullOnDelete();
            $table->json('callback')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('stk_requests');
        Schema::table('storefronts', function (Blueprint $table) {
            $table->dropColumn(['stk_shortcode', 'stk_shortcode_type', 'stk_passkey', 'stk_status', 'stk_live_at']);
        });
    }
};
