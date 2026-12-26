<?php

namespace App\Services\Plan;

use App\Models\Bill;
use App\Models\Contract;
use App\Models\Event;
use App\Models\GuestStay;
use App\Models\Task;
use App\Models\WeddingRole;
use App\Tenancy\CurrentWedding;
use Illuminate\Support\Carbon;

/**
 * The rules of the suggestions engine (plan §4.2): each looks at the plan
 * and raises a suggestion through SuggestionEngine (once per subject).
 * Contract deadlines and payment reminders are already added automatically
 * when a contract is confirmed (ContractApplier), and each traditional
 * ceremony's own to-dos when it's planned (TraditionPlanController).
 *
 * refresh() is cheap and safe to run often; it runs when suggestions are
 * listed and after the team or guest stays change.
 */
class PlanSuggestions
{
    public function __construct(private SuggestionEngine $engine) {}

    public function refresh(): void
    {
        $this->teamChanged();
        $this->contracts();
        $this->rooms();
        $this->registrar();
        $this->quotes();
        $this->ceremonies();
    }

    /** After people are added to the team. */
    public function teamChanged(): void
    {
        $roles = WeddingRole::pluck('role')->unique();

        if ($roles->contains('bridal_party')) {
            $this->engine->raise('bridal_party_added', 'bridal_party', 'Your bridal party is on the team',
                'Bridal parties usually need make-up, outfits, rooms and a clear part on the day.', [
                    ['title' => 'Agree the bridal party’s outfits and fittings', 'category' => 'attire', 'days_before' => 90],
                    ['title' => 'Book hair and make-up for the bridal party', 'category' => 'attire', 'days_before' => 60],
                    ['title' => 'Allocate rooms for the bridal party', 'category' => 'guests', 'days_before' => 30],
                    ['title' => 'Give each bridal party member their part on the day', 'category' => 'day-of', 'days_before' => 14],
                ]);
        }
        if ($roles->contains('mc')) {
            $this->engine->raise('mc_added', 'mc', 'You have an MC',
                'The MC runs the programme, so they need it early, with how to say the family names.', [
                    ['title' => 'Send the MC the programme, the key persons and how to pronounce family names', 'category' => 'day-of', 'days_before' => 14],
                ]);
        }
        if ($roles->intersect(['speech', 'vote_of_thanks', 'prayer'])->isNotEmpty()) {
            $this->engine->raise('speakers_added', 'speakers', 'Speakers and prayers are assigned',
                'Speeches run long unless people know their slot.', [
                    ['title' => 'Tell each speaker their slot and how long they have', 'category' => 'day-of', 'days_before' => 7],
                ]);
        }
        if ($roles->intersect(['usher', 'lead_usher'])->isNotEmpty()) {
            $this->engine->raise('ushers_added', 'ushers', 'Ushers are on the team',
                'Ushers seat guests faster with the seating chart in hand.', [
                    ['title' => 'Brief the ushers with the seating chart and reserved tables', 'category' => 'day-of', 'days_before' => 3],
                ]);
        }
    }

    /** Caterers need final numbers; photographers deliver weeks after. */
    private function contracts(): void
    {
        foreach (Contract::with('vendor', 'budgetItem')->get() as $contract) {
            $vendor = $contract->vendor?->name ?? 'the vendor';
            $category = $contract->budgetItem?->category;

            if ($category === 'catering' && ! $this->hasTask(['final', 'number'])) {
                $counts = Event::main()->counts();
                $this->engine->raise('caterer_numbers', "contract:{$contract->id}", "Give {$vendor} your final guest numbers",
                    sprintf('%d guests have confirmed so far and %d haven’t answered. Caterers usually want the number about a week before; allow a few extra (around 5%%) for guests who come without answering.', $counts['confirmed'], $counts['pending']), [
                        ['title' => "Give {$vendor} the final guest numbers", 'category' => 'vendors', 'days_before' => 7, 'priority' => 'high',
                            'notes' => 'Count from the RSVPs page: confirmed guests plus about 5% for late answers.'],
                    ]);
            }
            if ($category === 'photography') {
                $this->engine->raise('photo_delivery', "contract:{$contract->id}", "Remember {$vendor}’s delivery",
                    'Photos and videos usually arrive 7–8 weeks after the wedding; a reminder helps if they run late.', [
                        ['title' => "Check {$vendor} has delivered the photos and video", 'category' => 'after', 'days_before' => -56],
                    ]);
            }
        }
    }

    /** Each property with guests staying needs their room list before the day. */
    private function rooms(): void
    {
        foreach (GuestStay::pluck('property')->map(fn ($p) => trim($p))->unique(fn ($p) => mb_strtolower($p)) as $property) {
            if ($this->hasTask(['room', 'list'])) {
                continue;
            }
            $this->engine->raise('room_list', 'property:'.mb_strtolower($property), "Send {$property} your room list",
                'Hotels and venues want to know who is in which room, the nights and meal plans. Download it from Guest stays.', [
                    ['title' => "Send the room list to {$property}", 'category' => 'guests', 'days_before' => 14],
                ]);
        }
    }

    /** A civil or Christian wedding needs notice to the Registrar 21 days to 3 months before (research W1). */
    private function registrar(): void
    {
        $date = CurrentWedding::get()?->event_date;
        if (! $date) {
            return;
        }
        $earliest = Carbon::parse($date)->subDays(90)->format('j M Y');
        $latest = Carbon::parse($date)->subDays(21)->format('j M Y');
        $this->engine->raise('registrar_notice', 'wedding', 'Give notice of your marriage',
            'For a civil or church wedding, Kenyan law needs notice to the Registrar (or through your church) at least 21 days and no more than 3 months before. Skip this if your church handles it.', [
                ['title' => 'Give notice of the marriage to the Registrar', 'category' => 'legal', 'days_before' => 45, 'priority' => 'high',
                    'notes' => "Between {$earliest} and {$latest}. Both of you, with IDs; your church or the Registrar’s office has the form."],
            ]);
    }

    /** Quotes that stop being valid soon. */
    private function quotes(): void
    {
        $bills = Bill::with('vendor')->where('kind', 'quote')->where('status', 'current')
            ->whereNotNull('valid_until')->whereDate('valid_until', '>=', now()->toDateString())->get();
        foreach ($bills as $bill) {
            $vendor = $bill->vendor?->name ?? 'the vendor';
            $decide = $bill->valid_until->copy()->subDays(3);
            $this->engine->raise('quote_expiry', "bill:{$bill->id}", "{$vendor}’s quote is valid until ".$bill->valid_until->format('j M Y'),
                'After that the price may change. Decide, or ask them to hold it.', [
                    ['title' => "Decide on {$vendor}’s quote", 'category' => 'vendors',
                        'due_date' => ($decide->isPast() ? $bill->valid_until : $decide)->toDateString()],
                ]);
        }
    }

    /** Traditional ceremonies are led by the families: agree who speaks for each. */
    private function ceremonies(): void
    {
        foreach (Event::whereNotNull('tradition_slug')->get() as $event) {
            $due = $event->event_date ? Carbon::parse($event->event_date)->subDays(30) : null;
            $this->engine->raise('ceremony_elders', "event:{$event->id}", "Who speaks for the families at the {$event->name}?",
                'Traditional ceremonies are led by family and elders. Agree who speaks for each side, then add them to the Wedding team as family points of contact for this ceremony.', [
                    ['title' => "Agree who speaks for each family at the {$event->name}", 'category' => 'traditional',
                        'due_date' => $due && $due->isFuture() ? $due->toDateString() : null],
                ]);
        }
    }

    /** Is there already a to-do whose title has all these words (e.g. a contract deadline)? */
    private function hasTask(array $words): bool
    {
        return Task::pluck('title')->contains(fn ($title) => collect($words)->every(fn ($w) => str_contains(mb_strtolower($title), $w)));
    }
}
