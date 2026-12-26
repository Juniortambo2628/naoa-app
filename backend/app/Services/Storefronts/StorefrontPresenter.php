<?php

namespace App\Services\Storefronts;

use App\Models\Storefront;
use App\Models\StorefrontService;
use App\Models\StorefrontTerms;

/** How a storefront is shown: a directory card, the public page, or the owner's full editing view. */
class StorefrontPresenter
{
    public function __construct(private StorefrontChecklist $checklist) {}

    public function card(Storefront $s): array
    {
        $services = $s->services;
        $from = $services->pluck('price')->filter()->min();

        return [
            'id' => $s->id,
            'slug' => $s->slug,
            'name' => $s->displayName(),
            'county' => $s->county,
            'town' => $s->town,
            'is_venue' => $s->is_venue,
            'categories' => $services->pluck('category')->unique()->values(),
            'starting_price' => $from,
            'photo' => $s->photos->first()?->url,
            'badges' => $s->badges(),
            'max_capacity' => $s->is_venue ? (int) $s->spaces->map->maxCapacity()->max() : null,
        ];
    }

    public function page(Storefront $s): array
    {
        $s->loadMissing('services', 'currentTerms', 'photos', 'spaces', 'roomTypes', 'verifications');

        return $this->card($s) + [
            'legal_name' => $s->legal_name,
            'trading_name' => $s->trading_name,
            'description' => $s->description,
            'phone' => $s->phone,
            'email' => $s->email,
            'website' => $s->website,
            'complaints_channel' => $s->complaints_channel,
            'etims' => $s->etims,
            'services' => $s->services->map(fn (StorefrontService $x) => $this->service($x))->values(),
            'photos' => $s->photos->map->only('id', 'url', 'caption')->values(),
            'spaces' => $s->is_venue ? $s->spaces->values() : [],
            'room_types' => $s->is_venue ? $s->roomTypes->values() : [],
            'terms' => $s->currentTerms ? $this->terms($s->currentTerms) : null,
            'published_at' => $s->published_at?->toDateString(),
        ];
    }

    /** Everything, for the vendor editing their own storefront. */
    public function owner(Storefront $s): array
    {
        $s->loadMissing('services', 'currentTerms', 'photos', 'spaces', 'roomTypes', 'verifications');
        $missing = $this->checklist->missing($s);

        return $this->page($s) + [
            'status' => $s->status,
            'step' => $s->step,
            'business_type' => $s->business_type,
            'kra_pin' => $s->kra_pin,
            'brs_number' => $s->brs_number,
            'payment_methods' => $s->payment_methods ?? [],
            'verifications' => $s->verifications->unique('check')->values()->map->only('check', 'status', 'value', 'detail', 'checked_at'),
            'missing' => $missing,
            'complete' => $missing === [],
            // Payment Level 1 (gated): only shown while the switch is on.
            'stk' => \Okjt\Kit\Switches\Switches::on('mpesa') ? [
                'status' => $s->stk_status, 'shortcode' => $s->stk_shortcode, 'type' => $s->stk_shortcode_type,
                'has_passkey' => (bool) $s->stk_passkey, 'live_at' => $s->stk_live_at?->toDateString(),
            ] : null,
        ];
    }

    public function service(StorefrontService $x): array
    {
        return $x->only('id', 'category', 'name', 'description', 'inclusions', 'price_type', 'price', 'price_includes_tax', 'packages', 'extras')
            + ['category_label' => Storefront::CATEGORIES[$x->category] ?? $x->category];
    }

    public function terms(StorefrontTerms $t): array
    {
        return $t->only('id', 'version', 'payment_stages', 'refundable_deposit', 'refund_note', 'cancellation_by_client', 'cancellation_by_vendor',
            'postponement', 'late_delivery', 'delivery_time', 'guest_count', 'overtime', 'house_rules') + ['updated_at' => $t->updated_at?->toDateString()];
    }
}
