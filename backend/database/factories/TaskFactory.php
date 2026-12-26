<?php

namespace Database\Factories;

use App\Models\Task;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Task> */
class TaskFactory extends Factory
{
    protected $model = Task::class;

    public function definition(): array
    {
        return [
            'title' => fake()->randomElement(['Book the venue', 'Send invitations', 'Buy the rings', 'Confirm the caterer']),
            'category' => 'general',
            'priority' => 'normal',
        ];
    }
}
