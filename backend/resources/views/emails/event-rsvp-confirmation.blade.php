@extends('emails.layout')

@section('title', $subject ?? 'Your reply')

@section('content')
    <div style="text-align: center;">
        <h2 style="font-size: 24px; color: #4A3F35; margin-bottom: 20px;">Dear {{ $guest->name }},</h2>
        <p style="font-size: 16px; color: #6B5E53; line-height: 1.8; margin-bottom: 30px;">Thank you for letting us know. Here is what we have:</p>

        @foreach ($answers as $answer)
            <div style="background-color: #FAF8F6; padding: 20px 25px; border-radius: 15px; border: 1px solid #F0ECE9; margin-bottom: 15px; text-align: left;">
                <div style="font-size: 18px; color: #4A3F35;">{{ $answer['event']->name }}</div>
                <div style="font-size: 14px; color: #6B5E53; margin-top: 4px;">
                    {{ $answer['event']->event_date?->format('F jS, Y') ?? 'Date to be confirmed' }}@if ($answer['event']->event_time) · {{ $answer['event']->event_time->format('g:i A') }}@endif
                    @if ($answer['event']->venue) · {{ $answer['event']->venue }}@endif
                </div>
                <div style="font-size: 13px; margin-top: 8px; font-weight: bold; color: {{ $answer['attending'] ? '#16a34a' : '#b91c1c' }};">
                    {{ $answer['attending'] ? 'You’re coming' : 'You can’t make it' }}
                </div>
                @if ($answer['attending'] && $answer['event']->dress_code)
                    <div style="font-size: 13px; color: #8C8279; margin-top: 6px;"><strong>Dress code:</strong> {{ $answer['event']->dress_code }}</div>
                @endif
                @if ($answer['attending'] && ! empty($answer['event']->bring))
                    <div style="font-size: 13px; color: #8C8279; margin-top: 4px;"><strong>Please bring:</strong> {{ implode(', ', $answer['event']->bring) }}</div>
                @endif
            </div>
        @endforeach
    </div>
@endsection
