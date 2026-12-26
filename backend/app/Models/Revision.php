<?php

namespace App\Models;

use Okjt\Kit\Revisions\Revision as KitRevision;

/**
 * One entry in the admin version history: a snapshot of a record before and
 * after a change, so any version can be restored. Recorded automatically by
 * the RecordsRevisions trait. The OKJT kit's Revision (scoped to the current
 * wedding, kept 180 days, quick edits merged within 10 minutes).
 */
class Revision extends KitRevision {}
