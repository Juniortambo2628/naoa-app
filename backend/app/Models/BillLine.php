<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** A line on a bill. Zero-priced lines the vendor lists are kept as "included". */
class BillLine extends Model
{
    public $timestamps = false;

    protected $fillable = ['bill_id', 'description', 'quantity', 'unit_price', 'amount', 'included', 'order'];

    protected $casts = [
        'quantity' => 'float',
        'unit_price' => 'float',
        'amount' => 'float',
        'included' => 'boolean',
    ];
}
