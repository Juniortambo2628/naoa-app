<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Payments read from M-Pesa and bank messages (plan Phase 3): the bank's own
 * reference beside the M-Pesa one (a transfer from a bank has both), who was
 * paid as the message names them, and whether the payment was later reversed.
 * Reversed payments stay on record but no longer count as paid.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('budget_payments', function (Blueprint $table) {
            $table->string('bank_reference', 100)->nullable()->after('reference')->index();
            $table->string('payee')->nullable()->after('bank_reference');
            $table->string('status', 20)->default('ok')->after('payee');
            $table->index('reference');
        });
    }

    public function down(): void
    {
        Schema::table('budget_payments', function (Blueprint $table) {
            $table->dropIndex(['reference']);
            $table->dropIndex(['bank_reference']);
            $table->dropColumn(['bank_reference', 'payee', 'status']);
        });
    }
};
