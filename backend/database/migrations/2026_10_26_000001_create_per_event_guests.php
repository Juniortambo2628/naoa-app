<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * A wedding becomes a series of events (the wedding day and, for many
 * couples, the traditional ceremonies before it), each with its own guests,
 * invitations, designs and seating.
 *
 * The main event keeps the storage it has always had — RSVP, table and
 * check-in on `guests`, invitations with no event_id, designs in Settings,
 * tables with no event_id — so everything that reads those keeps working.
 * Other events use the new rows. `event_guest` lists who is invited to each
 * event, the main one included.
 *
 * Every wedding gets a main event: its earliest event, or a new "Wedding
 * day" when it has none, and every guest is invited to it.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->boolean('is_main')->default(false)->after('wedding_id');
            $table->unsignedSmallInteger('sequence')->default(0)->after('is_main');
            $table->string('tradition_slug', 40)->nullable();
            $table->string('stage_key', 80)->nullable();
            $table->string('hosted_at', 20)->nullable();
            $table->string('visibility', 20)->default('public');
            $table->text('dress_code')->nullable();
            $table->json('bring')->nullable();
            // One event per tradition step and wedding, kept by the wizard
            // (no composite index: older migrations drop events.wedding_id).
        });
        // A traditional event's time and place are often settled later.
        Schema::table('events', function (Blueprint $table) {
            $table->time('event_time')->nullable()->change();
            $table->string('venue')->nullable()->change();
        });

        Schema::create('event_guest', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('wedding_id')->nullable()->index();
            $table->foreignId('event_id')->constrained()->cascadeOnDelete();
            $table->foreignId('guest_id')->constrained()->cascadeOnDelete();
            $table->string('role', 80)->nullable();
            // Answers for events other than the main one (its answers stay on guests).
            $table->string('rsvp_status', 20)->default('pending');
            $table->text('rsvp_message')->nullable();
            $table->unsignedTinyInteger('plus_ones_allowed')->default(0);
            $table->string('invited_via', 20)->nullable();
            $table->foreignId('table_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamp('checked_in_at')->nullable();
            $table->timestamp('responded_at')->nullable();
            $table->timestamps();
            $table->unique(['event_id', 'guest_id']);
        });

        // One invitation per guest per event (was one per guest). The new index
        // comes first: on MySQL the guest_id foreign key needs an index to keep.
        // NULLs don't collide in a unique index, so the main event's one
        // invitation per guest is kept by Guest::createPendingInvitation().
        Schema::table('invitations', function (Blueprint $table) {
            $table->foreignId('event_id')->nullable()->after('guest_id')->constrained()->cascadeOnDelete();
            $table->unique(['guest_id', 'event_id']);
        });
        Schema::table('invitations', function (Blueprint $table) {
            $table->dropUnique(['guest_id']);
        });

        Schema::table('tables', function (Blueprint $table) {
            $table->foreignId('event_id')->nullable()->after('wedding_id')->constrained()->cascadeOnDelete();
        });

        Schema::create('invitation_designs', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('wedding_id')->nullable()->index();
            $table->foreignId('event_id')->constrained()->cascadeOnDelete();
            $table->string('type', 20);
            $table->longText('design');
            $table->string('template_key', 80)->nullable();
            $table->timestamps();
            $table->unique(['event_id', 'type']);
        });

        $this->backfill();
    }

    /** Give every wedding a main event and invite all its guests to it. */
    private function backfill(): void
    {
        $now = now();

        foreach (DB::table('weddings')->select('id', 'event_date')->orderBy('id')->cursor() as $wedding) {
            $mainId = DB::table('events')->where('wedding_id', $wedding->id)
                ->orderBy('event_date')->orderBy('id')->value('id');

            if ($mainId) {
                DB::table('events')->where('id', $mainId)->update(['is_main' => true]);
            } else {
                $mainId = DB::table('events')->insertGetId([
                    'wedding_id' => $wedding->id,
                    'is_main' => true,
                    'name' => 'Wedding day',
                    'event_date' => $wedding->event_date ?? $now->toDateString(),
                    'visibility' => 'public',
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }

            DB::table('guests')->where('wedding_id', $wedding->id)->select('id')->orderBy('id')
                ->chunk(500, function ($guests) use ($wedding, $mainId, $now) {
                    DB::table('event_guest')->insert($guests->map(fn ($g) => [
                        'wedding_id' => $wedding->id,
                        'event_id' => $mainId,
                        'guest_id' => $g->id,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ])->all());
                });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('invitation_designs');
        Schema::dropIfExists('event_guest');

        Schema::table('tables', function (Blueprint $table) {
            $table->dropConstrainedForeignId('event_id');
        });
        DB::table('invitations')->whereNotNull('event_id')->delete();
        Schema::table('invitations', function (Blueprint $table) {
            $table->unique('guest_id');
        });
        Schema::table('invitations', function (Blueprint $table) {
            $table->dropUnique(['guest_id', 'event_id']);
            $table->dropConstrainedForeignId('event_id');
        });

        // Events the old schema can't hold (no time or venue) — including the
        // "Wedding day" rows made by up() — go, with their schedule items.
        $orphans = DB::table('events')->whereNull('event_time')->orWhereNull('venue')->pluck('id');
        DB::table('schedule_items')->whereIn('event_id', $orphans)->delete();
        DB::table('events')->whereIn('id', $orphans)->delete();

        Schema::table('events', function (Blueprint $table) {
            $table->dropColumn(['is_main', 'sequence', 'tradition_slug', 'stage_key', 'hosted_at', 'visibility', 'dress_code', 'bring']);
        });
        Schema::table('events', function (Blueprint $table) {
            $table->time('event_time')->nullable(false)->change();
            $table->string('venue')->nullable(false)->change();
        });
    }
};
