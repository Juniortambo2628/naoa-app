<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Naoa's tenancy: an account (a couple or a planning business) owns weddings;
 * people get access to a wedding through wedding_user, with a role there.
 *
 * References to users are plain indexed columns (no database foreign keys),
 * as in the collaboration tables: some hosts' users table cannot be
 * referenced (MySQL 1824). Every step checks what exists, so a half-finished
 * run can simply run again.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('accounts')) {
            Schema::create('accounts', function (Blueprint $table) {
                $table->id();
                $table->string('name');
                $table->string('type', 20)->default('couple'); // couple | planner
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('account_user')) {
            Schema::create('account_user', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('account_id')->index();
                $table->unsignedBigInteger('user_id')->index();
                $table->string('role', 20)->default('owner'); // owner | staff
                $table->timestamps();
                $table->unique(['account_id', 'user_id']);
            });
        }

        if (! Schema::hasTable('weddings')) {
            Schema::create('weddings', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('account_id')->index();
                $table->string('name');
                $table->string('slug', 80)->unique();
                $table->date('event_date')->nullable();
                $table->string('status', 20)->default('active'); // active | suspended | archived
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('wedding_user')) {
            Schema::create('wedding_user', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('wedding_id')->index();
                $table->unsignedBigInteger('user_id')->index();
                $table->string('role', 20)->default('editor'); // owner | editor | viewer
                $table->timestamps();
                $table->unique(['wedding_id', 'user_id']);
            });
        }

        if (! Schema::hasColumn('users', 'is_superadmin')) {
            Schema::table('users', fn (Blueprint $table) => $table->boolean('is_superadmin')->default(false));
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('users', 'is_superadmin')) {
            Schema::table('users', fn (Blueprint $table) => $table->dropColumn('is_superadmin'));
        }
        Schema::dropIfExists('wedding_user');
        Schema::dropIfExists('weddings');
        Schema::dropIfExists('account_user');
        Schema::dropIfExists('accounts');
    }
};
