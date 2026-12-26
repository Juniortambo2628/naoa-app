<?php

namespace Database\Factories;

use App\Models\Account;
use App\Models\Wedding;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Wedding> */
class WeddingFactory extends Factory
{
    public function definition(): array
    {
        $name = fake()->firstName().' & '.fake()->firstName();

        return [
            'account_id' => Account::factory(),
            'name' => $name,
            'slug' => Wedding::uniqueSlug($name.'-'.fake()->unique()->numberBetween(1, 99999)),
            'event_date' => now()->addMonths(6)->toDateString(),
            'status' => Wedding::STATUS_ACTIVE,
            'published_at' => now(),
        ];
    }

    public function unpublished(): static
    {
        return $this->state(fn () => ['published_at' => null]);
    }
}
