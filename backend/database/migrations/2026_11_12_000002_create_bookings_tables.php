<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Booking a storefront from a wedding. The couple sees the storefront's terms
 * and accepts or declines them; an acceptance records exactly which version
 * was accepted, by whom and when, keeps a copy of the wording, and a PDF of
 * the agreement goes to both sides at once (Consumer Protection Act, plan
 * §4.6, research L2/L3). Naoa is not a party to the booking.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('bookings', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('wedding_id')->nullable()->index();
            $table->foreignId('storefront_id')->constrained()->cascadeOnDelete();
            $table->foreignId('storefront_service_id')->nullable()->constrained()->nullOnDelete();
            $table->string('package')->nullable();
            $table->foreignId('venue_space_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('event_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('vendor_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('budget_item_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('contract_id')->nullable()->constrained()->nullOnDelete();
            $table->string('status', 20)->default('accepted')->index();
            $table->decimal('price', 12, 2)->nullable();
            $table->unsignedInteger('guests')->nullable();
            $table->date('event_date')->nullable();
            $table->time('start_time')->nullable();
            $table->time('end_time')->nullable();
            $table->date('delivery_date');
            $table->text('notes')->nullable();
            $table->text('vendor_note')->nullable();
            $table->foreignId('booked_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('vendor_responded_at')->nullable();
            $table->timestamps();
        });

        Schema::create('terms_acceptances', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('wedding_id')->nullable()->index();
            $table->foreignId('booking_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('storefront_id')->constrained()->cascadeOnDelete();
            $table->foreignId('storefront_terms_id')->constrained('storefront_terms')->restrictOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('decision', 10);
            $table->json('terms_snapshot');
            $table->string('ip', 45)->nullable();
            $table->string('user_agent')->nullable();
            $table->string('pdf_path')->nullable();
            $table->json('emailed_to')->nullable();
            $table->timestamp('emailed_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('terms_acceptances');
        Schema::dropIfExists('bookings');
    }
};
