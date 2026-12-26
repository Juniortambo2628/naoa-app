<?php

use App\Models\BudgetItem;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * M-Pesa prompts (payment Level 1) move to the OKJT kit's
 * okjt_mpesa_payments (Okjt\Kit\Payments\Mpesa\MpesaPayment): the budget
 * line as the payable, the vendor's storefront as the payee
 * ("storefront:{id}"), the payment stage and recorded budget payment in
 * meta, and succeeded as the kit's paid. The callback token stays the same,
 * so a prompt in flight is still answered. Safaricom's raw callback isn't
 * kept (it held the payer's phone number). Then stk_requests is dropped.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('okjt_mpesa_payments')) {
            Schema::create('okjt_mpesa_payments', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('workspace_id')->nullable()->index();
                $table->nullableMorphs('payable');
                $table->unsignedBigInteger('requested_by')->nullable();
                $table->string('payee', 100)->nullable();
                $table->string('phone', 20);
                $table->unsignedInteger('amount');
                $table->string('account_reference', 12);
                $table->string('status', 20)->default('pending')->index();
                $table->string('callback_token', 64)->unique();
                $table->string('merchant_request_id', 100)->nullable();
                $table->string('checkout_request_id', 100)->nullable()->index();
                $table->string('result_code', 20)->nullable();
                $table->string('result_desc')->nullable();
                $table->string('mpesa_receipt', 20)->nullable()->unique();
                $table->timestamp('paid_at')->nullable();
                $table->timestamp('last_queried_at')->nullable();
                $table->json('meta')->nullable();
                $table->timestamps();
            });
        }

        if (Schema::hasTable('stk_requests')) {
            $morph = (new BudgetItem)->getMorphClass();
            DB::table('stk_requests')->orderBy('id')->each(function ($r) use ($morph) {
                DB::table('okjt_mpesa_payments')->insert([
                    'workspace_id' => $r->wedding_id,
                    'payable_type' => $morph,
                    'payable_id' => $r->budget_item_id,
                    'requested_by' => $r->requested_by,
                    'payee' => 'storefront:'.$r->storefront_id,
                    'phone' => $r->phone,
                    'amount' => (int) round((float) $r->amount),
                    'account_reference' => substr((string) $r->account_reference, 0, 12),
                    'status' => $r->status === 'succeeded' ? 'paid' : $r->status,
                    'callback_token' => $r->callback_token,
                    'merchant_request_id' => $r->merchant_request_id,
                    'checkout_request_id' => $r->checkout_request_id,
                    'result_code' => $r->result_code !== null ? (string) $r->result_code : null,
                    'result_desc' => $r->result_desc,
                    'mpesa_receipt' => $r->mpesa_receipt !== null ? substr($r->mpesa_receipt, 0, 20) : null,
                    'paid_at' => $r->paid_at,
                    'meta' => json_encode(array_filter(['payment_stage_id' => $r->payment_stage_id, 'budget_payment_id' => $r->budget_payment_id])) ?: null,
                    'created_at' => $r->created_at,
                    'updated_at' => $r->updated_at,
                ]);
            });
            Schema::drop('stk_requests');
        }
    }

    public function down(): void
    {
        if (! Schema::hasTable('stk_requests')) {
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
        DB::table('okjt_mpesa_payments')->where('payable_type', (new BudgetItem)->getMorphClass())->orderBy('id')->each(function ($p) {
            $meta = json_decode((string) $p->meta, true) ?: [];
            $storefront = preg_match('/^storefront:(\d+)$/', (string) $p->payee, $m) ? (int) $m[1] : null;
            if (! $storefront) {
                return;
            }
            DB::table('stk_requests')->insert([
                'wedding_id' => $p->workspace_id, 'budget_item_id' => $p->payable_id, 'payment_stage_id' => $meta['payment_stage_id'] ?? null,
                'storefront_id' => $storefront, 'requested_by' => $p->requested_by, 'phone' => $p->phone, 'amount' => $p->amount,
                'account_reference' => $p->account_reference, 'callback_token' => $p->callback_token,
                'merchant_request_id' => $p->merchant_request_id, 'checkout_request_id' => $p->checkout_request_id,
                'status' => $p->status === 'paid' ? 'succeeded' : $p->status,
                'result_code' => is_numeric($p->result_code) ? (int) $p->result_code : null, 'result_desc' => $p->result_desc,
                'mpesa_receipt' => $p->mpesa_receipt, 'paid_at' => $p->paid_at, 'budget_payment_id' => $meta['budget_payment_id'] ?? null,
                'created_at' => $p->created_at, 'updated_at' => $p->updated_at,
            ]);
        });
        Schema::drop('okjt_mpesa_payments');
    }
};
