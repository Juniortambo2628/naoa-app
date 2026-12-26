<?php

namespace Database\Factories;

use App\Models\BudgetItem;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<BudgetItem> */
class BudgetItemFactory extends Factory
{
    protected $model = BudgetItem::class;

    public function definition(): array
    {
        return [
            'category' => fake()->randomElement(BudgetItem::CATEGORIES),
            'name' => fake()->randomElement(['Venue hire', 'Catering', 'Photographer', 'Tent and chairs', 'Wedding gown']),
            'estimated' => fake()->numberBetween(10, 300) * 1000,
            'actual' => null,
        ];
    }
}
