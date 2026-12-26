<?php

namespace App\Models\Concerns;

/**
 * Keeps a version history of the model in `revisions` (see Revision), which
 * powers the admin "Version history" panel and the sidebar "new" badges.
 *
 * Models set `protected string $revisionModule` to the admin module (sidebar
 * key) they belong to, and may override revisionModule() / revisionLabel() /
 * revisionIgnored(). The OKJT kit's RecordsRevisions.
 */
trait RecordsRevisions
{
    use \Okjt\Kit\Revisions\RecordsRevisions;
}
