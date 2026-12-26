@extends('emails.layout')

@section('title', 'Your reminder to RSVP')

@section('content')
    <div style="text-align: center;">
        <h2 style="font-size: 24px; color: #4A3F35; margin-bottom: 20px;">Dear {{ $guest->name }},</h2>

        <p style="font-size: 16px; color: #6B5E53; line-height: 1.8; margin-bottom: 30px;">
            You asked for a reminder to RSVP to {{ $couple }}. The wedding is on {{ $weddingDate }}, and they’d love your answer by {{ $replyBy }}.
        </p>

        <div class="button-wrapper">
            <a href="{{ $rsvpUrl }}" class="button">Reply Now</a>
        </div>

        <p style="font-size: 14px; color: #6B5E53; margin-top: 30px; line-height: 1.8;">
            If you’ve already answered, there’s nothing more to do. You asked for this one reminder on their wedding website, and we’ve now deleted the address you gave for it.
        </p>
    </div>
@endsection
