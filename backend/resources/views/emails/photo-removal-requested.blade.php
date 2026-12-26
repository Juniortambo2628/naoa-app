@extends('emails.layout')

@section('title', 'A photo to look at')

@section('content')
    <div style="text-align: center;">
        <h2 style="font-size: 24px; color: #4A3F35; margin-bottom: 20px;">{{ $removal->name }} asked for a photo of {{ $whose }} to be taken down</h2>

        <p style="font-size: 16px; color: #6B5E53; line-height: 1.8; margin-bottom: 30px;">
            We’ve already hidden it from the {{ $wedding->name }} website. Remove it, or put it back if it doesn’t show {{ $whose }}, by {{ $due }}. If nothing is done by then, Naoa removes it.
        </p>

        @if ($removal->reason)
            <p style="font-size: 16px; color: #6B5E53; line-height: 1.8; margin-bottom: 30px;">They wrote: “{{ $removal->reason }}”</p>
        @endif

        <div class="button-wrapper">
            <a href="{{ $galleryUrl }}" class="button">See the Request</a>
        </div>
    </div>
@endsection
