<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Enquiries move to the OKJT kit's contact messages (okjt_contact_messages,
 * Okjt\Kit\Content\ContactMessage): the wedding as workspace_id, `type`
 * (guest, vendor, other) as `topic`, and statuses in the kit's words
 * (pending → new, closed → archived; replied stays). Every row is copied,
 * then Naoa's table is dropped.
 *
 * The kit keeps contact messages out of the version history (they are
 * personal data), so the old enquiries' history rows, which held copies of
 * the messages, are deleted. down() copies the messages back, not that
 * history.
 */
return new class extends Migration
{
    private const STATUS_TO_KIT = ['pending' => 'new', 'closed' => 'archived', 'replied' => 'replied'];

    public function up(): void
    {
        if (! Schema::hasTable('okjt_contact_messages')) {
            Schema::create('okjt_contact_messages', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('workspace_id')->nullable()->index();
                $table->string('name', 100);
                $table->string('email', 150);
                $table->string('topic', 60)->nullable();
                $table->string('subject', 150)->nullable();
                $table->text('message');
                $table->string('status', 20)->default('new')->index();
                $table->text('reply_message')->nullable();
                $table->timestamp('replied_at')->nullable();
                $table->unsignedBigInteger('replied_by')->nullable();
                $table->timestamps();
                $table->index('created_at');
            });
        }

        if (Schema::hasTable('enquiries')) {
            DB::table('enquiries')->orderBy('id')->each(function ($row) {
                DB::table('okjt_contact_messages')->insert([
                    'workspace_id' => $row->wedding_id ?? null,
                    'name' => mb_substr((string) $row->name, 0, 100),
                    'email' => mb_substr((string) $row->email, 0, 150),
                    'topic' => $row->type ?? null,
                    'subject' => $row->subject !== null ? mb_substr($row->subject, 0, 150) : null,
                    'message' => (string) $row->message,
                    'status' => self::STATUS_TO_KIT[$row->status] ?? 'new',
                    'reply_message' => $row->reply_message,
                    'replied_at' => $row->replied_at,
                    'created_at' => $row->created_at,
                    'updated_at' => $row->updated_at,
                ]);
            });
            Schema::drop('enquiries');
        }

        if (Schema::hasTable('revisions')) {
            DB::table('revisions')->where('subject_type', 'App\\Models\\Enquiry')->delete();
        }
    }

    public function down(): void
    {
        if (! Schema::hasTable('enquiries')) {
            Schema::create('enquiries', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('wedding_id')->nullable()->index();
                $table->string('name');
                $table->string('email');
                $table->string('type')->default('guest');
                $table->string('subject')->nullable();
                $table->text('message');
                $table->text('reply_message')->nullable();
                $table->timestamp('replied_at')->nullable();
                $table->string('status')->default('pending')->index();
                $table->timestamps();
            });
        }
        $back = array_flip(self::STATUS_TO_KIT) + ['read' => 'pending'];
        DB::table('okjt_contact_messages')->orderBy('id')->each(function ($row) use ($back) {
            DB::table('enquiries')->insert([
                'wedding_id' => $row->workspace_id, 'name' => $row->name, 'email' => $row->email,
                'type' => $row->topic ?? 'guest', 'subject' => $row->subject, 'message' => $row->message,
                'reply_message' => $row->reply_message, 'replied_at' => $row->replied_at,
                'status' => $back[$row->status] ?? 'pending',
                'created_at' => $row->created_at, 'updated_at' => $row->updated_at,
            ]);
        });
        Schema::drop('okjt_contact_messages');
    }
};
