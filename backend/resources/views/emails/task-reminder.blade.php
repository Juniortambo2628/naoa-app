@extends('emails.layout')

@section('title', 'A reminder for '.$wedding->name)

@section('content')
<div style="text-align: left; padding: 20px; background: #fff; border-radius: 12px; border: 1px solid #f0ece9;">
    <p style="color: #8C8279; margin-top: 0;">A reminder from your to-do list for {{ $wedding->name }}:</p>
    <h2 style="color: #4A3F35; margin: 0 0 8px;">{{ $task->title }}</h2>
    @if ($task->due_date)
    <p style="color: #A67B5B; margin: 0 0 12px;"><strong>Due {{ $task->due_date->format('l j F Y') }}</strong></p>
    @endif
    @if ($task->notes)
    <div style="margin: 16px 0; padding: 15px; background: #faf8f6; border-radius: 8px; border-left: 4px solid #A67B5B;">
        <p style="white-space: pre-wrap; color: #4A3F35; margin: 0;">{{ $task->notes }}</p>
    </div>
    @endif
    <p style="text-align: center; margin: 30px 0 10px;">
        <a href="{{ $link }}" style="background: #A67B5B; color: #fff; padding: 12px 28px; border-radius: 999px; text-decoration: none; font-weight: bold;">Open your to-do list</a>
    </p>
</div>
@endsection
