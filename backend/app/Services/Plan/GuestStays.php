<?php

namespace App\Services\Plan;

use App\Models\BudgetItem;
use App\Models\GuestStay;
use Illuminate\Support\Collection;

/**
 * Rooms from guest stays: the room list a property needs (who is in which
 * room, which nights, meal plan, who pays), and what the couple's rooms cost,
 * kept on one budget line per property ("Rooms – <property>").
 */
class GuestStays
{
    /** @return list<array{room: string, guests: list<string>, room_type: ?string, meal_plan: ?string, check_in: string, check_out: string, nights: int, payer: string, rate_per_night: ?float, cost: ?float}> */
    public function roomList(string $property): array
    {
        return $this->rooms(GuestStay::with('guest:id,name')->get()->filter(fn (GuestStay $s) => strcasecmp(trim($s->property), trim($property)) === 0))
            ->sortBy(fn ($r) => [$r['check_in'], $r['room']])->values()->all();
    }

    /** One row per room (sharers together). */
    public function rooms(Collection $stays): Collection
    {
        return $stays->groupBy(fn (GuestStay $s) => $s->roomKey())->map(function (Collection $sharing) {
            $first = $sharing->first();
            $rate = $sharing->pluck('rate_per_night')->filter()->max();

            return [
                'room' => $first->room ?: '—',
                'guests' => $sharing->map(fn ($s) => $s->guest?->name)->filter()->values()->all(),
                'room_type' => $first->room_type,
                'meal_plan' => $first->meal_plan,
                'check_in' => $first->check_in->toDateString(),
                'check_out' => $first->check_out->toDateString(),
                'nights' => $first->nights(),
                'payer' => $first->payer,
                'rate_per_night' => $rate,
                'cost' => $rate ? round($rate * $first->nights(), 2) : null,
            ];
        })->values();
    }

    /**
     * Keep each property's couple-paid rooms on a budget line: the line's
     * estimate is the rooms' cost (rate × nights, once per shared room).
     * A line is only made once some couple-paid room has a rate; its actual
     * cost and payments are left to the person (and to bills).
     */
    public function syncBudget(): void
    {
        $couple = GuestStay::where('payer', 'couple')->get();
        foreach ($couple->groupBy(fn ($s) => mb_strtolower(trim($s->property))) as $stays) {
            $cost = $this->rooms($stays)->sum('cost');
            $item = $stays->pluck('budget_item_id')->filter()->first()
                ? BudgetItem::find($stays->pluck('budget_item_id')->filter()->first())
                : null;
            if (! $item && $cost <= 0) {
                continue;
            }
            $item ??= BudgetItem::create([
                'category' => 'accommodation', 'name' => 'Rooms – '.trim($stays->first()->property),
                'estimated' => 0, 'order' => (int) BudgetItem::max('order') + 1,
            ]);
            $item->update(['estimated' => $cost]);
            GuestStay::whereIn('id', $stays->pluck('id'))->update(['budget_item_id' => $item->id]);
        }
        // Stays no longer paid by the couple come off the line; a line left with none costs nothing.
        $left = GuestStay::where('payer', '!=', 'couple')->whereNotNull('budget_item_id')->pluck('budget_item_id')->unique();
        GuestStay::where('payer', '!=', 'couple')->whereNotNull('budget_item_id')->update(['budget_item_id' => null]);
        $this->zeroUnused($left);
    }

    /** Lines that no couple-paid stay uses any more (after a change or a deletion) go to zero. */
    public function zeroUnused(Collection $itemIds): void
    {
        foreach ($itemIds->filter()->unique() as $id) {
            if (! GuestStay::where('budget_item_id', $id)->exists()) {
                BudgetItem::whereKey($id)->update(['estimated' => 0]);
            }
        }
    }
}
