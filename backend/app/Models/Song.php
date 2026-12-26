<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * A song a guest can pick when they ask for one. The list is the same for
 * every wedding and is kept here, so what a guest types goes to nobody else.
 * It comes from MusicBrainz and Wikidata, whose data is free to use (CC0):
 * resources/songs.tsv.gz, a title and an artist a line, the best known first.
 */
class Song extends Model
{
    public $timestamps = false;

    protected $fillable = ['title', 'artist', 'words'];

    /** Songs with every word typed, each at the start of a word in the title or artist. */
    public static function matching(string $typed, int $limit = 8): Collection
    {
        $words = array_slice(array_filter(explode(' ', self::words($typed))), 0, 8);

        if ($words === []) {
            return collect();
        }

        $query = self::query()->orderBy('id')->limit($limit);

        foreach ($words as $word) {
            $query->where('words', 'like', "% {$word}%");
        }

        return $query->get(['title', 'artist']);
    }

    /** Replace the list with the one in the file. */
    public static function loadList(?string $file = null): int
    {
        $rows = [];
        $count = 0;

        DB::transaction(function () use ($file, &$rows, &$count) {
            DB::table('songs')->delete();
            $save = function () use (&$rows, &$count) {
                DB::table('songs')->insert($rows);
                $count += count($rows);
                $rows = [];
            };

            foreach (gzfile($file ?? resource_path('songs.tsv.gz'), 0) as $line) {
                [$title, $artist] = explode("\t", rtrim($line, "\n"));
                $rows[] = ['id' => $count + count($rows) + 1, 'title' => $title, 'artist' => $artist, 'words' => ' '.self::words("{$title} {$artist}")];

                if (count($rows) === 1000) {
                    $save();
                }
            }

            if ($rows) {
                $save();
            }
        });

        return $count;
    }

    /** Lower case, no accents or punctuation: "Beyoncé’s" and "beyonces" are the same. */
    private static function words(string $text): string
    {
        $plain = Str::lower(Str::ascii(str_replace(["'", '’', '‘'], '', $text)));

        return trim(preg_replace('/[^a-z0-9]+/', ' ', $plain));
    }
}
