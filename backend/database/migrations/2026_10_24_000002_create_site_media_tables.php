<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Naoa's own (marketing) site: pictures staff upload in the console, and which
 * picture each place on the public pages shows instead of its default.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('site_media', function (Blueprint $table) {
            $table->id();
            $table->string('path');
            $table->string('small_path');
            $table->string('alt')->default('');
            $table->unsignedInteger('width');
            $table->unsignedInteger('height');
            $table->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('site_photo_placements', function (Blueprint $table) {
            $table->id();
            $table->string('key', 64)->unique();
            $table->json('images');
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('site_photo_placements');
        Schema::dropIfExists('site_media');
    }
};
