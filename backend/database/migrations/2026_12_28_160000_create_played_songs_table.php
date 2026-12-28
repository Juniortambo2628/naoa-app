<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** What played at the wedding, and when (App\Models\PlayedSong). */
    public function up(): void
    {
        Schema::create('played_songs', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('wedding_id')->nullable();
            // Where it came from, if either. Not foreign keys: a song that played stays when these go.
            $table->unsignedBigInteger('playlist_song_id')->nullable();
            $table->unsignedBigInteger('song_request_id')->nullable()->index();
            $table->string('title');
            $table->string('artist')->default('');
            $table->dateTime('played_at');
            $table->timestamps();
            $table->index(['wedding_id', 'played_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('played_songs');
    }
};
