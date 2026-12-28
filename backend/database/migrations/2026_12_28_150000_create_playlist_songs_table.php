<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** The couple's playlist (App\Models\PlaylistSong): their own picks and songs guests asked for. */
    public function up(): void
    {
        Schema::create('playlist_songs', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('wedding_id')->nullable()->index();
            // Who asked for it is read from the request, so it goes when the request or the name does.
            // Not a foreign key: undoing a removal must work after the request is gone.
            $table->unsignedBigInteger('song_request_id')->nullable();
            $table->string('title');
            $table->string('artist')->default('');
            $table->unsignedInteger('order')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('playlist_songs');
    }
};
