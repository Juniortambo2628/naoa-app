<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use RuntimeException;

/**
 * Creates (or updates) a Naoa administrator — platform staff, not a wedding's
 * owner — from NAOA_ADMIN_EMAIL / NAOA_ADMIN_PASSWORD:
 *
 *   NAOA_ADMIN_EMAIL=you@okjtech.co.ke NAOA_ADMIN_PASSWORD='…' php artisan db:seed --class=AdminUserSeeder --force
 */
class AdminUserSeeder extends Seeder
{
    public function run(): void
    {
        $email = env('NAOA_ADMIN_EMAIL');
        $password = env('NAOA_ADMIN_PASSWORD');
        if (! $email || ! $password || strlen($password) < 12) {
            throw new RuntimeException('Set NAOA_ADMIN_EMAIL and NAOA_ADMIN_PASSWORD (12+ characters).');
        }

        $user = User::updateOrCreate(['email' => $email], ['name' => 'Naoa Admin', 'password' => $password]);
        $user->forceFill(['is_superadmin' => true, 'email_verified_at' => $user->email_verified_at ?? now()])->save();
    }
}
