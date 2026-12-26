<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Tenancy\CurrentWedding;
use App\Traits\ApiResponse;
use App\Traits\NormalizesUrls;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class MediaController extends Controller
{
    use ApiResponse, NormalizesUrls;

    public function upload(Request $request)
    {
        $request->validate([
            'image' => 'required|image|max:10240', // Max 10MB
        ]);

        if ($request->hasFile('image')) {
            $file = $request->file('image');
            $filename = time().'_'.Str::random(10).'.'.$file->getClientOriginalExtension();

            // On the shared storage disk (kept across deploys), per wedding.
            $path = $file->storeAs(CurrentWedding::folder('uploads'), $filename, 'public');
            $url = '/storage/'.$path;

            return $this->successResponse([
                'url' => $url,
            ], 'Image uploaded successfully');
        }

        return $this->errorResponse('No image uploaded', 400);
    }
}
