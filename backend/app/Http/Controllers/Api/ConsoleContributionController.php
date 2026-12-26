<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ConsoleAuditLog;
use App\Models\Contribution;
use App\Traits\ApiResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Naoa staff moderate community contributions: every one, hidden included,
 * with who wrote it and why it was flagged; hide, restore or mark reviewed.
 */
class ConsoleContributionController extends Controller
{
    use ApiResponse;

    public function index(Request $request)
    {
        $request->validate([
            'status' => ['nullable', Rule::in(['all', 'flagged', Contribution::STATUS_VISIBLE, Contribution::STATUS_HIDDEN, Contribution::STATUS_PROMOTED])],
            'q' => 'nullable|string|max:100',
        ]);

        $query = Contribution::query()->with(['user:id,name,email', 'flags'])->latest('id');
        match ($request->input('status', 'all')) {
            'all' => null,
            'flagged' => $query->where('flags_count', '>', 0),
            default => $query->where('status', $request->status),
        };
        if ($request->filled('q')) {
            $q = $request->q;
            $query->where(fn ($w) => $w->where('body', 'like', "%{$q}%")
                ->orWhere('tradition_slug', 'like', "%{$q}%")
                ->orWhere('community_name', 'like', "%{$q}%"));
        }

        return $this->successResponse([
            'counts' => [
                'all' => Contribution::count(),
                'visible' => Contribution::where('status', Contribution::STATUS_VISIBLE)->count(),
                'hidden' => Contribution::where('status', Contribution::STATUS_HIDDEN)->count(),
                'promoted' => Contribution::where('status', Contribution::STATUS_PROMOTED)->count(),
                'flagged' => Contribution::where('flags_count', '>', 0)->count(),
            ],
            'contributions' => $query->paginate(50)->through(fn (Contribution $c) => $c->toArray() + ['score' => round($c->score(), 3)]),
        ]);
    }

    public function update(Request $request, Contribution $contribution)
    {
        $data = $request->validate([
            'status' => ['required', Rule::in([Contribution::STATUS_VISIBLE, Contribution::STATUS_HIDDEN, Contribution::STATUS_PROMOTED])],
            'note' => 'nullable|string|max:1000',
        ]);
        $before = $contribution->status;

        $contribution->forceFill([
            'status' => $data['status'],
            'moderated_by' => $request->user()->id,
            'moderated_at' => now(),
            'moderation_note' => $data['note'] ?? null,
        ])->save();

        ConsoleAuditLog::recordSite('contribution.'.$data['status'], $contribution->label(), [
            'before' => $before, 'after' => $data['status'], 'note' => $data['note'] ?? null,
        ]);

        return $this->successResponse($contribution->fresh(['user:id,name,email', 'flags']));
    }
}
