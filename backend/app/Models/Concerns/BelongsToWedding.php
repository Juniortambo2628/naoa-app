<?php

namespace App\Models\Concerns;

use App\Models\Wedding;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Okjt\Kit\Workspace\BelongsToWorkspace;

/**
 * A row that belongs to one wedding. While a wedding is current (every API
 * request that names one), queries only see that wedding's rows — including
 * route-model binding, so another wedding's id is simply "not found" — and
 * new rows are created in it. The OKJT kit's BelongsToWorkspace (its scope is
 * named "wedding", see config/okjt.php).
 */
trait BelongsToWedding
{
    use BelongsToWorkspace;

    public function wedding(): BelongsTo
    {
        return $this->belongsTo(Wedding::class);
    }
}
