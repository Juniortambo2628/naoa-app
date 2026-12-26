<?php

namespace App\Support;

/**
 * The marriage traditions, as written in the frontend (src/config/traditions.js)
 * and copied to resources/traditions.json by `npm run traditions:export`:
 * each community's stages, their stable keys and the event each suggests.
 */
class Traditions
{
    private static ?array $all = null;

    /** @return array<int, array{slug: string, name: string, language: ?string, depth: string, stages: array}> */
    public static function all(): array
    {
        return self::$all ??= json_decode(file_get_contents(resource_path('traditions.json')), true);
    }

    public static function find(string $slug): ?array
    {
        return collect(self::all())->firstWhere('slug', $slug);
    }

    /** A stage by its key ("luo:ayie"), with its position in the tradition (1-based) as `sequence`. */
    public static function stage(string $key): ?array
    {
        $tradition = self::find(strtok($key, ':'));
        foreach ($tradition['stages'] ?? [] as $i => $stage) {
            if ($stage['key'] === $key) {
                return $stage + ['sequence' => $i + 1, 'tradition' => $tradition['slug']];
            }
        }

        return null;
    }
}
