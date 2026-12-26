<?php

namespace App\Services;

use App\Models\BudgetItem;
use App\Models\BudgetPayment;
use App\Models\Setting;
use App\Tenancy\CurrentWedding;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

/**
 * The numbers behind the budget page for the current wedding: totals, a
 * split by category, spending month by month, payments coming up, and
 * plain-language insights drawn from them.
 */
class BudgetInsights
{
    /** A line counts as over its estimate once it passes it by this share. */
    public const OVER_ESTIMATE = 0.10;

    /** Payments due within this many days are "coming up". */
    public const UPCOMING_DAYS = 30;

    /** @param  Collection<int, BudgetItem>  $items  with payments loaded */
    public function summarise(Collection $items, ?float $total, string $currency): array
    {
        $money = fn (float $n) => $currency.' '.number_format($n);
        $today = Carbon::today();

        $estimated = round($items->sum('estimated'), 2);
        $committed = round($items->sum('cost'), 2);
        $paid = round($items->sum('paid'), 2);
        $balance = round($items->sum('balance'), 2);

        $byCategory = $items->groupBy('category')->map(fn (Collection $group, string $category) => [
            'category' => $category,
            'estimated' => round($group->sum('estimated'), 2),
            'cost' => round($group->sum('cost'), 2),
            'paid' => round($group->sum('paid'), 2),
            'count' => $group->count(),
        ])->sortByDesc('cost')->values();

        $owing = $items->filter(fn (BudgetItem $i) => $i->balance > 0 && $i->due_date);
        $overdue = $owing->filter(fn (BudgetItem $i) => $i->due_date->lt($today))->sortBy('due_date')->values();
        $upcoming = $owing->filter(fn (BudgetItem $i) => $i->due_date->betweenIncluded($today, $today->copy()->addDays(self::UPCOMING_DAYS)))
            ->sortBy('due_date')->values();

        $monthly = $this->monthly($items->flatMap->payments->where('status', '!=', 'reversed'));

        return [
            'totals' => [
                'budget' => $total,
                'estimated' => $estimated,
                'committed' => $committed,
                'paid' => $paid,
                'balance' => $balance,
                'remaining' => $total === null ? null : round($total - $committed, 2),
            ],
            'by_category' => $byCategory,
            'monthly' => $monthly,
            'overdue' => $overdue->map(fn (BudgetItem $i) => $this->due($i))->all(),
            'upcoming' => $upcoming->map(fn (BudgetItem $i) => $this->due($i))->all(),
            'insights' => $this->insights($items, $total, $committed, $paid, $byCategory, $overdue, $upcoming, $money),
        ];
    }

    /** The current wedding's budget, as the API returns it. */
    public function forCurrentWedding(): array
    {
        $items = BudgetItem::with('payments')->orderBy('order')->orderBy('id')->get();
        $total = Setting::getValue('budget_total');
        $currency = Setting::getValue('budget_currency') ?: 'KES';

        return [
            'currency' => $currency,
            'items' => $items,
            'summary' => $this->summarise($items, is_numeric($total) ? (float) $total : null, $currency),
        ];
    }

    private function due(BudgetItem $item): array
    {
        return ['id' => $item->id, 'name' => $item->name, 'vendor' => $item->vendor, 'due_date' => $item->due_date->toDateString(), 'balance' => $item->balance];
    }

    /** Payments per month, with the running total. */
    private function monthly(Collection $payments): array
    {
        $running = 0;

        return $payments->groupBy(fn (BudgetPayment $p) => $p->paid_on->format('Y-m'))
            ->sortKeys()
            ->map(function (Collection $group, string $month) use (&$running) {
                $running += $group->sum('amount');

                return ['month' => $month, 'paid' => round($group->sum('amount'), 2), 'cumulative' => round($running, 2)];
            })->values()->all();
    }

    private function insights(Collection $items, ?float $total, float $committed, float $paid, Collection $byCategory, Collection $overdue, Collection $upcoming, callable $money): array
    {
        $out = [];
        $add = function (string $tone, string $title, string $text) use (&$out) {
            $out[] = compact('tone', 'title', 'text');
        };

        if ($items->isEmpty()) {
            $add('info', 'Start with the big costs', 'Add the venue, catering and the traditional ceremony first — they usually shape everything else.');

            return $out;
        }

        if ($total === null) {
            $add('info', 'Set your total budget', 'Tell Naoa how much you can spend in all, and it will show what is left and warn you before you go over.');
        } elseif ($committed > $total) {
            $add('warning', 'Over budget', 'Your plans come to '.$money($committed).' — '.$money($committed - $total).' more than your budget of '.$money($total).'.');
        } elseif ($total > 0 && $committed / $total >= 0.9) {
            $add('warning', 'Almost fully committed', round($committed / $total * 100).'% of your budget is already spoken for. '.$money($total - $committed).' is left.');
        } else {
            $add('good', 'Room in the budget', $money($total - $committed).' of your '.$money($total).' budget is still free to allocate.');
        }

        $over = $items->filter(fn (BudgetItem $i) => $i->actual !== null && $i->estimated > 0 && $i->actual > $i->estimated * (1 + self::OVER_ESTIMATE))
            ->sortByDesc(fn (BudgetItem $i) => $i->actual - $i->estimated)->take(3);
        foreach ($over as $item) {
            $extra = $item->actual - $item->estimated;
            $add('warning', $item->name.' is over its estimate', 'It costs '.$money($extra).' ('.round($extra / $item->estimated * 100).'%) more than you planned.');
        }

        if ($overdue->isNotEmpty()) {
            $add('warning', $overdue->count() === 1 ? 'A payment is overdue' : $overdue->count().' payments are overdue',
                $money($overdue->sum('balance')).' should already have been paid — starting with '.$overdue->first()->name.'.');
        }
        if ($upcoming->isNotEmpty()) {
            $add('info', 'Coming up in the next '.self::UPCOMING_DAYS.' days',
                $money($upcoming->sum('balance')).' across '.$upcoming->count().' '.($upcoming->count() === 1 ? 'payment' : 'payments').', the first on '.$upcoming->first()->due_date->format('j M').'.');
        }

        $top = $byCategory->first();
        if ($top && $committed > 0 && $byCategory->count() > 1) {
            $add('info', (BudgetItem::LABELS[$top['category']] ?? ucfirst($top['category'])).' is your biggest cost', 'It is '.round($top['cost'] / $committed * 100).'% of everything you have planned.');
        }

        $estimatesOnly = $items->whereNull('actual')->count();
        if ($estimatesOnly > 0) {
            $add('info', $estimatesOnly === 1 ? 'One cost is still an estimate' : $estimatesOnly.' costs are still estimates',
                'Update them with the real price as quotes come in, so your totals stay true.');
        }

        $date = CurrentWedding::get()?->event_date;
        if ($date && $committed > 0 && $date->isFuture()) {
            $add('info', Carbon::today()->diffInDays($date).' days to go', 'You have paid '.round($paid / $committed * 100).'% ('.$money($paid).') of what you have committed.');
        }

        return $out;
    }
}
