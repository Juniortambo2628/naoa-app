<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Requests to delete someone's data move to the OKJT kit's table
 * (okjt_erasure_requests, Okjt\Kit\Privacy\ErasureRequest): the same
 * columns, with the wedding as workspace_id and the matched guest as
 * subject_id. Every row is copied, done and open alike, then Naoa's own
 * table is dropped. down() copies them back.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('okjt_erasure_requests')) {
            Schema::create('okjt_erasure_requests', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('workspace_id')->nullable()->index();
                $table->string('name', 120);
                $table->string('email', 191)->nullable();
                $table->string('phone', 50)->nullable();
                $table->text('details')->nullable();
                $table->string('subject_id', 64)->nullable();
                $table->string('status', 20)->default('received')->index();
                $table->timestamp('due_at')->index();
                $table->timestamp('completed_at')->nullable();
                $table->unsignedBigInteger('handled_by')->nullable();
                $table->text('outcome')->nullable();
                $table->timestamps();
            });
        }

        if (Schema::hasTable('erasure_requests')) {
            DB::table('erasure_requests')->orderBy('id')->each(function ($row) {
                DB::table('okjt_erasure_requests')->insert([
                    'workspace_id' => $row->wedding_id,
                    'name' => mb_substr($row->name, 0, 120),
                    'email' => $row->email,
                    'phone' => $row->phone,
                    'details' => $row->details,
                    'subject_id' => $row->guest_id !== null ? (string) $row->guest_id : null,
                    'status' => $row->status,
                    'due_at' => $row->due_at,
                    'completed_at' => $row->completed_at,
                    'handled_by' => $row->handled_by,
                    'outcome' => $row->outcome,
                    'created_at' => $row->created_at,
                    'updated_at' => $row->updated_at,
                ]);
            });
            Schema::drop('erasure_requests');
        }
    }

    public function down(): void
    {
        if (! Schema::hasTable('erasure_requests')) {
            Schema::create('erasure_requests', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('wedding_id')->nullable()->index();
                $table->foreignId('guest_id')->nullable()->constrained()->nullOnDelete();
                $table->string('name');
                $table->string('email')->nullable();
                $table->string('phone', 50)->nullable();
                $table->text('details')->nullable();
                $table->string('status', 20)->default('received')->index();
                $table->timestamp('due_at');
                $table->timestamp('completed_at')->nullable();
                $table->foreignId('handled_by')->nullable()->constrained('users')->nullOnDelete();
                $table->text('outcome')->nullable();
                $table->timestamps();
            });
        }
        DB::table('okjt_erasure_requests')->orderBy('id')->each(function ($row) {
            DB::table('erasure_requests')->insert([
                'wedding_id' => $row->workspace_id,
                'guest_id' => $row->subject_id !== null && DB::table('guests')->where('id', $row->subject_id)->exists() ? (int) $row->subject_id : null,
                'name' => $row->name, 'email' => $row->email, 'phone' => $row->phone, 'details' => $row->details,
                'status' => $row->status, 'due_at' => $row->due_at, 'completed_at' => $row->completed_at,
                'handled_by' => $row->handled_by, 'outcome' => $row->outcome,
                'created_at' => $row->created_at, 'updated_at' => $row->updated_at,
            ]);
        });
        Schema::drop('okjt_erasure_requests');
    }
};
