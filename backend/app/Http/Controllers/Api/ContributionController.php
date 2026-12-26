<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Contribution;
use App\Models\ContributionFlag;
use App\Models\ContributionVote;
use App\Models\User;
use App\Support\Traditions;
use App\Traits\ApiResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Community contributions to the traditions guide. Anyone can read them;
 * anyone signed in to Naoa can add one, vote (not on their own) and flag.
 * Readers see each with its votes, best-supported first, never mixed into
 * Naoa's own text. Contributors appear by first name only.
 */
class ContributionController extends Controller
{
    use ApiResponse;

    /** A community's contributions (public), with how many there are per step. */
    public function index(string $slug)
    {
        abort_unless(Traditions::find($slug), 404, 'We don’t have that community’s traditions.');

        $contributions = Contribution::published()->where('tradition_slug', $slug)->get();

        return $this->successResponse([
            'contributions' => $this->present($contributions),
            'by_stage' => $contributions->whereNotNull('stage_key')->countBy('stage_key'),
        ]);
    }

    /** Communities the guide doesn't cover yet, as people have suggested them (public). */
    public function communities()
    {
        $contributions = Contribution::published()->whereNotNull('community_name')->get();

        return $this->successResponse($contributions
            ->groupBy(fn ($c) => Str::title(mb_strtolower(trim($c->community_name))))
            ->map(fn ($group, $name) => ['name' => $name, 'contributions' => $this->present($group)])
            ->sortByDesc(fn ($c) => count($c['contributions']))
            ->values());
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'tradition_slug' => ['nullable', 'required_without:community_name', 'prohibits:community_name', Rule::in(array_column(Traditions::all(), 'slug'))],
            'community_name' => ['nullable', 'required_without:tradition_slug', 'string', 'min:2', 'max:100'],
            'stage_key' => ['nullable', 'string', function ($attribute, $value, $fail) use ($request) {
                if (! Traditions::stage($value) || ! str_starts_with($value, $request->input('tradition_slug').':')) {
                    $fail('That step isn’t part of this community’s traditions.');
                }
            }],
            'kind' => ['required', Rule::in(Contribution::KINDS)],
            'body' => 'required|string|min:20|max:2000',
            'source_url' => 'nullable|url:http,https|max:500',
            'accept_guidelines' => 'accepted',
        ], [
            'accept_guidelines.accepted' => 'Please read and accept the community guidelines.',
            'tradition_slug.prohibits' => 'Choose a community we cover, or name a new one — not both.',
        ]);
        if (isset($data['community_name'])) {
            $data['kind'] = 'new_community';
            $data['stage_key'] = null;
        }

        $contribution = Contribution::create([
            'user_id' => $request->user()->id,
            'display_name' => self::firstName($request->user()),
            'status' => Contribution::STATUS_VISIBLE,
        ] + collect($data)->except('accept_guidelines')->all());

        return $this->createdResponse($this->present(collect([$contribution]))[0], 'Thank you — your contribution is up');
    }

    /** Vote 1 (agree), -1 (disagree) or 0 (take the vote back). */
    public function vote(Request $request, Contribution $contribution)
    {
        $data = $request->validate(['value' => ['required', 'integer', Rule::in([-1, 0, 1])]]);
        $this->ensurePublished($contribution);
        if ($contribution->user_id === $request->user()->id) {
            return $this->errorResponse('You can’t vote on your own contribution.', 422);
        }

        DB::transaction(function () use ($contribution, $request, $data) {
            $data['value'] === 0
                ? ContributionVote::where('contribution_id', $contribution->id)->where('user_id', $request->user()->id)->delete()
                : ContributionVote::updateOrCreate(['contribution_id' => $contribution->id, 'user_id' => $request->user()->id], ['value' => $data['value']]);
            $contribution->recount();
        });

        return $this->successResponse($this->present(collect([$contribution->fresh()]))[0]);
    }

    /** Ask a moderator to look. Enough flags from different people hide it until they do. */
    public function flag(Request $request, Contribution $contribution)
    {
        $data = $request->validate([
            'reason' => ['required', Rule::in(Contribution::FLAG_REASONS)],
            'note' => 'nullable|string|max:500',
        ]);
        $this->ensurePublished($contribution);

        DB::transaction(function () use ($contribution, $request, $data) {
            ContributionFlag::updateOrCreate(['contribution_id' => $contribution->id, 'user_id' => $request->user()->id], $data);
            $contribution->recount();
            if ($contribution->status === Contribution::STATUS_VISIBLE && $contribution->flags_count >= Contribution::AUTO_HIDE_FLAGS) {
                $contribution->forceFill([
                    'status' => Contribution::STATUS_HIDDEN,
                    'moderated_at' => now(),
                    'moderation_note' => 'Hidden automatically after '.Contribution::AUTO_HIDE_FLAGS.' flags; waiting for review.',
                ])->save();
            }
        });

        return $this->successResponse(null, 'Thank you — a moderator will take a look');
    }

    /** Contributors can take their own contribution down. */
    public function destroy(Request $request, Contribution $contribution)
    {
        abort_unless($contribution->user_id === $request->user()->id, 403, 'You can only remove your own contributions.');
        $contribution->delete();

        return $this->deletedResponse('Your contribution is removed');
    }

    private function ensurePublished(Contribution $contribution): void
    {
        abort_unless(in_array($contribution->status, [Contribution::STATUS_VISIBLE, Contribution::STATUS_PROMOTED], true), 404);
    }

    /** "Amina Wanjiru" → "Amina": all readers see of a contributor. */
    public static function firstName(User $user): string
    {
        return Str::limit(Str::before(trim($user->name), ' ') ?: 'Someone', 60, '');
    }

    /**
     * As readers see them: reviewed ones first, then by how well supported,
     * then newest — with the signed-in reader's own vote, flag and authorship.
     *
     * @param  Collection<int, Contribution>  $contributions
     */
    private function present(Collection $contributions): array
    {
        $viewer = auth('sanctum')->user();
        $ids = $contributions->pluck('id');
        $myVotes = $viewer ? ContributionVote::whereIn('contribution_id', $ids)->where('user_id', $viewer->id)->pluck('value', 'contribution_id') : collect();
        $myFlags = $viewer ? ContributionFlag::whereIn('contribution_id', $ids)->where('user_id', $viewer->id)->pluck('contribution_id')->all() : [];

        return $contributions
            ->sortBy([
                fn ($a, $b) => ($b->status === Contribution::STATUS_PROMOTED) <=> ($a->status === Contribution::STATUS_PROMOTED),
                fn ($a, $b) => $b->score() <=> $a->score(),
                fn ($a, $b) => $b->created_at <=> $a->created_at,
            ])
            ->map(fn (Contribution $c) => [
                'id' => $c->id,
                'tradition_slug' => $c->tradition_slug,
                'community_name' => $c->community_name,
                'stage_key' => $c->stage_key,
                'kind' => $c->kind,
                'body' => $c->body,
                'source_url' => $c->source_url,
                'contributor' => $c->user_id ? $c->display_name : null,
                'reviewed' => $c->status === Contribution::STATUS_PROMOTED,
                'upvotes' => $c->upvotes,
                'downvotes' => $c->downvotes,
                'score' => round($c->score(), 3),
                'created_at' => $c->created_at,
                'my_vote' => (int) ($myVotes[$c->id] ?? 0),
                'flagged_by_me' => in_array($c->id, $myFlags, true),
                'mine' => $viewer !== null && $c->user_id === $viewer->id,
            ])
            ->values()
            ->all();
    }
}
