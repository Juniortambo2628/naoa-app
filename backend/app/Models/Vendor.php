<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

/**
 * A business the wedding deals with (venue, caterer, make-up artist…), as the
 * couple or planner knows it. Created by hand or from an uploaded document.
 * Storefront listings that vendors manage themselves come in a later phase.
 */
class Vendor extends Model
{
    use Concerns\BelongsToWedding;

    protected $fillable = ['name', 'phone', 'email', 'kra_pin', 'payment_methods', 'notes'];

    protected $casts = [
        'payment_methods' => 'array',
    ];

    /** The storefront this address-book entry was booked from, if any. */
    public function storefront(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(Storefront::class);
    }

    public function bills(): HasMany
    {
        return $this->hasMany(Bill::class);
    }

    public function credits(): HasMany
    {
        return $this->hasMany(VendorCredit::class);
    }

    public function budgetItems(): HasMany
    {
        return $this->hasMany(BudgetItem::class);
    }

    /**
     * A name reduced for matching: lower case, no punctuation, and without
     * filler words a vendor writes differently from one invoice to the next.
     */
    public static function matchKey(string $name): string
    {
        $key = Str::of($name)->lower()->ascii()->replaceMatches('/[^a-z0-9 ]+/', ' ');
        $words = array_diff(explode(' ', (string) $key), ['', 'ltd', 'limited', 'the', 'by', 'and', 'co', 'company', 'enterprises', 'services']);

        return implode(' ', $words);
    }

    /** Phone numbers compared on their last nine digits (07…/+2547… are the same line). */
    public static function phoneKey(?string $phone): ?string
    {
        $digits = preg_replace('/\D+/', '', (string) $phone);

        return strlen($digits) >= 9 ? substr($digits, -9) : null;
    }
}
