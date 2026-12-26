<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Phase 6 of the v2 plan: storefronts that vendors and venues run themselves.
 *
 * A storefront belongs to a vendor account (accounts.type = vendor), not to a
 * wedding: couples and planners find it in the directory and book it. The
 * wedding's own address book (`vendors`) links to the storefront it was
 * booked from. Terms are versioned so each acceptance points at exactly the
 * wording the couple saw.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('storefronts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('account_id')->constrained('accounts')->cascadeOnDelete();
            $table->string('slug')->unique();
            $table->string('status', 20)->default('draft')->index();
            $table->string('step', 20)->default('business');
            $table->string('legal_name')->nullable();
            $table->string('trading_name')->nullable();
            $table->string('business_type', 20)->nullable();
            $table->string('kra_pin', 20)->nullable();
            $table->string('brs_number', 40)->nullable();
            $table->string('phone', 50)->nullable();
            $table->string('email')->nullable();
            $table->string('website')->nullable();
            $table->string('county', 60)->nullable()->index();
            $table->string('town', 80)->nullable();
            $table->text('description')->nullable();
            $table->text('complaints_channel')->nullable();
            $table->boolean('is_venue')->default(false)->index();
            $table->json('payment_methods')->nullable();
            $table->string('etims', 20)->default('none');
            $table->timestamp('etims_checked_at')->nullable();
            $table->timestamp('published_at')->nullable();
            $table->timestamps();
        });

        // What Naoa checked, how and when: badges quote these rows, never a bare "Verified".
        Schema::create('storefront_verifications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('storefront_id')->constrained()->cascadeOnDelete();
            $table->string('check', 30);
            $table->string('status', 20);
            $table->string('value')->nullable();
            $table->string('detail')->nullable();
            $table->string('document_path')->nullable();
            $table->timestamp('checked_at')->nullable();
            $table->foreignId('checked_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->index(['storefront_id', 'check']);
        });

        Schema::create('storefront_services', function (Blueprint $table) {
            $table->id();
            $table->foreignId('storefront_id')->constrained()->cascadeOnDelete();
            $table->string('category', 30)->index();
            $table->string('name');
            $table->text('description')->nullable();
            $table->json('inclusions')->nullable();
            $table->string('price_type', 10)->default('from');
            $table->decimal('price', 12, 2)->nullable();
            $table->boolean('price_includes_tax')->default(true);
            $table->json('packages')->nullable();
            $table->json('extras')->nullable();
            $table->unsignedInteger('order')->default(0);
            $table->timestamps();
        });

        Schema::create('storefront_terms', function (Blueprint $table) {
            $table->id();
            $table->foreignId('storefront_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('version');
            $table->json('payment_stages')->nullable();
            $table->decimal('refundable_deposit', 12, 2)->nullable();
            $table->text('refund_note')->nullable();
            $table->json('cancellation_by_client')->nullable();
            $table->text('cancellation_by_vendor')->nullable();
            $table->text('postponement')->nullable();
            $table->text('late_delivery')->nullable();
            $table->string('delivery_time')->nullable();
            $table->json('guest_count')->nullable();
            $table->json('overtime')->nullable();
            $table->json('house_rules')->nullable();
            $table->timestamps();
            $table->unique(['storefront_id', 'version']);
        });

        Schema::create('storefront_photos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('storefront_id')->constrained()->cascadeOnDelete();
            $table->string('path');
            $table->string('caption')->nullable();
            $table->unsignedInteger('order')->default(0);
            $table->timestamps();
        });

        Schema::create('venue_spaces', function (Blueprint $table) {
            $table->id();
            $table->foreignId('storefront_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('setting', 20)->default('outdoor');
            $table->unsignedInteger('area_sqm')->nullable();
            $table->json('capacity')->nullable();
            $table->decimal('fee', 12, 2)->nullable();
            $table->json('mandatory_extras')->nullable();
            $table->json('optional_extras')->nullable();
            $table->string('floor_plan_path')->nullable();
            $table->string('embed_url')->nullable();
            $table->unsignedInteger('order')->default(0);
            $table->timestamps();
        });

        Schema::create('venue_room_types', function (Blueprint $table) {
            $table->id();
            $table->foreignId('storefront_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->unsignedInteger('count')->default(1);
            $table->json('rates')->nullable();
            $table->unsignedInteger('order')->default(0);
            $table->timestamps();
        });

        Schema::table('vendors', function (Blueprint $table) {
            $table->foreignId('storefront_id')->nullable()->after('wedding_id')->constrained()->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('vendors', function (Blueprint $table) {
            $table->dropConstrainedForeignId('storefront_id');
        });
        Schema::dropIfExists('venue_room_types');
        Schema::dropIfExists('venue_spaces');
        Schema::dropIfExists('storefront_photos');
        Schema::dropIfExists('storefront_terms');
        Schema::dropIfExists('storefront_services');
        Schema::dropIfExists('storefront_verifications');
        Schema::dropIfExists('storefronts');
    }
};
