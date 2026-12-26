<?php

use App\Models\Song;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** The songs guests can pick from, the best known first (App\Models\Song). */
    public function up(): void
    {
        Schema::create('songs', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->string('artist');
            $table->string('words', 400);
        });

        if (! app()->environment('testing')) {
            Song::loadList();
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('songs');
    }
};
