<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Tenancy\CurrentWedding;
use App\Traits\ApiResponse;
use App\Traits\NormalizesUrls;
use Illuminate\Http\Request;

class MediaController extends Controller
{
    use ApiResponse, NormalizesUrls;

    public function upload(Request $request)
    {
        $request->validate([
            'image' => 'required|image|max:10240', // Max 10MB
        ]);

        if ($request->hasFile('image')) {
            // On the shared storage disk (kept across deploys), per wedding. store()
            // names the file by its content, not by the name it was sent with.
            $path = $request->file('image')->store(CurrentWedding::folder('uploads'), 'public');
            $url = '/storage/'.$path;

            return $this->successResponse([
                'url' => $url,
            ], 'Image uploaded successfully');
        }

        return $this->errorResponse('No image uploaded', 400);
    }
}
