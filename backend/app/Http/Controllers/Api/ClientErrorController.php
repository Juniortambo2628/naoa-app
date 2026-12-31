<?php

namespace App\Http\Controllers\Api;

use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Okjt\Kit\Http\Controllers\ClientErrorController as KitClientErrorController;

/**
 * Errors in a visitor's browser, kept 7 days by the kit without names, emails
 * or link details. In Naoa an address says more than elsewhere: /w/{slug}
 * usually holds the couple's names and /rsvp/{code} a guest's own code, so
 * both are taken out of everything that is kept.
 */
class ClientErrorController extends KitClientErrorController
{
    public function store(Request $request): Response
    {
        foreach (['page', 'source', 'message', 'stack'] as $field) {
            if (is_string($text = $request->input($field))) {
                $request->merge([$field => self::withoutWedding($text)]);
            }
        }

        return parent::store($request);
    }

    /** "/w/amina-tom/rsvp/LO2J85UX" → "/w/-/rsvp/-". */
    public static function withoutWedding(string $text): string
    {
        return preg_replace(
            ['~/(w|weddings)/[^/\s?#"\'<>():]+~i', '~/(rsvp|invitation|code)/[^/\s?#"\'<>():]+~i'],
            '/$1/-',
            $text,
        ) ?? '';
    }
}
