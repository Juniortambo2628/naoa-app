@extends('emails.layout')

@section('title', $subject ?? 'Wedding Invitation')

@section('content')
    <div style="text-align: center;">
        <h2 style="font-size: 24px; color: #4A3F35; margin-bottom: 20px;">Dear {{ $guest->name }},</h2>
        
        <p style="font-size: 16px; color: #6B5E53; line-height: 1.8; margin-bottom: 20px;">
            {!! nl2br(e($messageText)) !!}
        </p>

        @if (! empty($event))
            <div style="background-color: #F8F5F2; padding: 20px 25px; border-radius: 16px; margin-bottom: 20px; border: 1px solid #F0ECE9; text-align: left;">
                <p style="margin: 0 0 8px 0; font-size: 20px; color: #4A3F35;">{{ $event->name }}</p>
                <p style="margin: 0; font-size: 14px; color: #6B5E53;">{{ $weddingDate }}@if ($event->event_time) · {{ $event->event_time->format('g:i A') }}@endif</p>
                @if ($event->venue)
                    <p style="margin: 4px 0 0 0; font-size: 14px; color: #6B5E53;">{{ $event->venue }}</p>
                @endif
                @if ($event->dress_code)
                    <p style="margin: 10px 0 0 0; font-size: 13px; color: #8C8279;"><strong>Dress code:</strong> {{ $event->dress_code }}</p>
                @endif
                @if (! empty($event->bring))
                    <p style="margin: 6px 0 0 0; font-size: 13px; color: #8C8279;"><strong>Please bring:</strong> {{ implode(', ', $event->bring) }}</p>
                @endif
            </div>
        @endif

        <div style="background-color: #F8F5F2; padding: 25px; border-radius: 16px; margin-bottom: 30px; border: 1px solid #F0ECE9;">
            <p style="margin: 0; font-size: 12px; text-transform: uppercase; letter-spacing: 2px; color: #8C8279; font-weight: bold;">Your Personal RSVP Code</p>
            <p style="margin: 10px 0 0 0; font-size: 32px; font-weight: bold; color: #A67B5B; letter-spacing: 6px;">{{ $rsvpCode }}</p>
        </div>

        <div class="button-wrapper">
            <a href="{{ $rsvpUrl }}" class="button">View Invitation & RSVP</a>
        </div>

        @php
            $dateRaw = ! empty($event) && $event->event_date
                ? $event->event_date->format('Y-m-d').($event->event_time ? ' '.$event->event_time->format('H:i') : '')
                : (empty($event) ? \App\Support\WeddingInfo::weddingDate() : '');
            $dateClean = str_replace(['-', ':', ' '], '', substr($dateRaw, 0, 16));

            $venue = ! empty($event) ? ($event->venue ?? '') : \App\Support\WeddingInfo::venueName();
            $title = ! empty($event)
                ? $event->name . ' — ' . \App\Support\WeddingInfo::coupleNames()
                : \App\Support\WeddingInfo::coupleNames() . "'s Wedding";
            
            $googleCalendarUrl = "https://calendar.google.com/calendar/render?action=TEMPLATE" . 
                "&text=" . urlencode($title) . 
                "&dates=" . $dateClean . "/" . $dateClean . 
                "&location=" . urlencode($venue) . 
                "&details=" . urlencode("We are so happy to share our special day with you!");
            
            $icsUrl = \App\Support\WeddingInfo::calendarUrl($dateRaw, $venue, $title);
        @endphp

        @if($dateRaw !== '')
        <div style="margin-top: 30px; padding: 20px; border-top: 1px solid #F0ECE9;">
            <p style="font-size: 13px; color: #8C8279; margin-bottom: 15px;">Add this celebration to your calendar:</p>
            <div style="text-align: center;">
                <a href="{{ $googleCalendarUrl }}" target="_blank" style="display: inline-block; font-size: 12px; color: #A67B5B; text-decoration: none; padding: 10px 20px; border: 1px solid #A67B5B; border-radius: 50px; margin: 5px;">Google Calendar</a>
                <a href="{{ $icsUrl }}" target="_blank" style="display: inline-block; font-size: 12px; color: #A67B5B; text-decoration: none; padding: 10px 20px; border: 1px solid #A67B5B; border-radius: 50px; margin: 5px;">Apple / Outlook (.ics)</a>
            </div>
        </div>
        @endif

        <p style="font-size: 12px; color: #A67B5B; margin-top: 25px; font-weight: bold; text-transform: uppercase; letter-spacing: 1px;">
            A personalized invitation card is attached
        </p>
        
        <p style="font-size: 14px; color: #8C8279; margin-top: 40px; font-style: italic;">
            {{ $rsvpDeadline ? "Please respond by {$rsvpDeadline}." : 'Please respond as soon as you can.' }}
        </p>
    </div>
@endsection
