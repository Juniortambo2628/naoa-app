<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Phase 4 part 3: where guests sleep, as the planner arranges it. A guest can
 * have several stays (two nights in town, then the venue); guests with the
 * same property and room share it. Couple-paid rooms feed the budget. The
 * hotel a guest reports on the guest site stays in guest_travel_details.
 * Quotes also get the date they stop being valid.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('guest_stays', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('wedding_id')->nullable()->index();
            $table->foreignId('guest_id')->constrained()->cascadeOnDelete();
            $table->string('property');
            $table->string('room', 60)->nullable(); // guests with the same property + room share it
            $table->string('room_type', 60)->nullable();
            $table->string('meal_plan', 4)->nullable(); // RO | BB | HB | FB
            $table->date('check_in');
            $table->date('check_out');
            $table->string('payer', 10)->default('guest'); // couple | guest | family
            $table->decimal('rate_per_night', 12, 2)->nullable(); // for the room, not per person
            $table->foreignId('budget_item_id')->nullable()->constrained('budget_items')->nullOnDelete();
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        Schema::table('bills', function (Blueprint $table) {
            $table->date('valid_until')->nullable()->after('due_on');
        });
    }

    public function down(): void
    {
        Schema::table('bills', fn (Blueprint $table) => $table->dropColumn('valid_until'));
        Schema::dropIfExists('guest_stays');
    }
};
