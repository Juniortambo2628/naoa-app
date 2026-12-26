<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Suggestion;
use App\Services\Plan\PlanSuggestions;
use App\Services\Plan\SuggestionEngine;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Suggestions waiting for someone: accept adds their to-dos, dismiss hides them for good. */
class SuggestionController extends Controller
{
    use ApiResponse;

    public function __construct(private SuggestionEngine $engine) {}

    public function index(PlanSuggestions $rules): JsonResponse
    {
        $rules->refresh();

        return $this->successResponse(Suggestion::where('status', 'pending')->orderBy('id')->get()
            ->map(fn (Suggestion $s) => ['id' => $s->id, 'rule' => $s->rule, 'title' => $s->title, 'detail' => $s->detail, 'tasks' => $this->engine->preview($s)])
            ->values());
    }

    public function accept(Request $request, Suggestion $suggestion): JsonResponse
    {
        $added = $this->engine->accept($suggestion, $request->user()->id);

        return $this->successResponse(['added' => $added], $added ? ($added === 1 ? '1 to-do added' : "{$added} to-dos added") : 'Already on your to-do list');
    }

    public function dismiss(Request $request, Suggestion $suggestion): JsonResponse
    {
        $this->engine->dismiss($suggestion, $request->user()->id);

        return $this->successResponse(null, 'Dismissed');
    }
}
